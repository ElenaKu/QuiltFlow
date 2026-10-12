import express from "express";
import path from "path";
import fs from "fs";
import { spawn } from "child_process";
import { createServer as createViteServer } from "vite";

let pythonEnsurePromise: Promise<boolean> | null = null;

async function ensurePythonDependencies(): Promise<{ ready: boolean; error?: string }> {
  if (pythonEnsurePromise) {
    const r = await pythonEnsurePromise;
    return { ready: r, error: r ? undefined : "Libraries numpy/scipy/PIL are not installed in the Python environment." };
  }

  pythonEnsurePromise = (async () => {
    // 1. Quick test
    const isReady = await new Promise<boolean>((resolve) => {
      const p = spawn("python3", ["-c", "import numpy, scipy, PIL"]);
      p.on("close", (code) => resolve(code === 0));
      p.on("error", () => resolve(false));
    });

    if (isReady) return true;

    // 2. Try auto-installing via apt-get if available
    console.log("Python dependencies (numpy, scipy, PIL) not found. Attempting automatic installation...");
    const installSuccess = await new Promise<boolean>((resolve) => {
      const installProc = spawn("sh", [
        "-c",
        "which apt-get >/dev/null && apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends python3-numpy python3-scipy python3-pil",
      ]);
      installProc.on("close", (code) => resolve(code === 0));
      installProc.on("error", () => resolve(false));
    });

    if (installSuccess) {
      console.log("Python dependencies successfully installed via apt-get.");
      return true;
    }

    // 3. Fallback: try pip
    const pipSuccess = await new Promise<boolean>((resolve) => {
      const pipProc = spawn("sh", ["-c", "pip3 install numpy scipy pillow || pip install numpy scipy pillow"]);
      pipProc.on("close", (code) => resolve(code === 0));
      pipProc.on("error", () => resolve(false));
    });

    return pipSuccess;
  })();

  const ready = await pythonEnsurePromise;
  pythonEnsurePromise = null;
  return {
    ready,
    error: ready ? undefined : "Libraries numpy/scipy/PIL are not installed in Python environment. Automatic installation failed.",
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Verify python on startup in background
  ensurePythonDependencies().then((res) => {
    if (res.ready) {
      console.log("Python seamless detector dependencies (numpy, scipy, PIL) are ready.");
    } else {
      console.warn("Python seamless detector dependencies are not available:", res.error);
    }
  });

  // Middleware with high body limits for base64 fabric patterns
  app.use(express.json({ limit: "250mb" }));
  app.use(express.urlencoded({ extended: true, limit: "250mb" }));

  // Gracefully handle body-parser / payload limit errors with JSON responses
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && (err.type === "entity.too.large" || err.status === 413)) {
      return res.status(413).json({
        success: false,
        error: "Image payload exceeds server limit (Payload Too Large). Please use sequential processing.",
      });
    }
    if (err instanceof SyntaxError && "body" in err) {
      return res.status(400).json({ success: false, error: "Invalid JSON in request body." });
    }
    next(err);
  });

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({
      status: "ok",
      pythonAvailable: true,
      scriptExists: fs.existsSync(path.join(process.cwd(), "scripts", "seamless_detector.py")),
    });
  });

  // Single pattern analysis endpoint
  app.post("/api/seamless/analyze", async (req, res) => {
    const { id, imageUrl, name } = req.body;
    if (!imageUrl || typeof imageUrl !== "string") {
      return res.status(400).json({ error: "Missing or invalid imageUrl" });
    }

    const pyCheck = await ensurePythonDependencies();
    if (!pyCheck.ready) {
      return res.status(503).json({ error: pyCheck.error });
    }

    const tempDir = path.join(process.cwd(), "temp_patterns");
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    const timestamp = Date.now();
    const safeStem = (name || id || "pattern").replace(/[^a-zA-Z0-9_-]/g, "_");
    const tempFile = path.join(tempDir, `input_${safeStem}_${timestamp}.png`);

    try {
      if (imageUrl.startsWith("data:")) {
        const base64Data = imageUrl.replace(/^data:image\/\w+;base64,/, "");
        fs.writeFileSync(tempFile, Buffer.from(base64Data, "base64"));
      } else if (imageUrl.startsWith("http://") || imageUrl.startsWith("https://")) {
        const response = await fetch(imageUrl);
        if (!response.ok) {
          throw new Error(`Failed to download image from URL: ${response.statusText}`);
        }
        const arrayBuffer = await response.arrayBuffer();
        fs.writeFileSync(tempFile, Buffer.from(arrayBuffer));
      } else {
        // Assume raw base64 string
        fs.writeFileSync(tempFile, Buffer.from(imageUrl, "base64"));
      }

      const scriptPath = path.join(process.cwd(), "scripts", "seamless_detector.py");
      const pythonProcess = spawn("python3", [
        scriptPath,
        "--input_file",
        tempFile,
        "--include_base64",
      ]);

      let stdout = "";
      let stderr = "";
      let isResolved = false;

      // Timeout safety (90 seconds per image)
      const timeoutId = setTimeout(() => {
        if (!isResolved) {
          isResolved = true;
          try { pythonProcess.kill("SIGKILL"); } catch (_) {}
          try { if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile); } catch (_) {}
          res.status(504).json({ error: "Seamless analysis timeout (exceeded 90s)." });
        }
      }, 90000);

      pythonProcess.stdout.on("data", (data) => {
        stdout += data.toString();
      });

      pythonProcess.stderr.on("data", (data) => {
        stderr += data.toString();
      });

      pythonProcess.on("close", (code) => {
        if (isResolved) return;
        isResolved = true;
        clearTimeout(timeoutId);

        try {
          if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
        } catch (_) {}

        if (code !== 0) {
          console.error("Python script stderr:", stderr);
          return res.status(500).json({ error: stderr.trim() || `Analysis script failed with exit code ${code}` });
        }

        const match = stdout.match(/__JSON_RESULT_START__([\s\S]*?)__JSON_RESULT_END__/);
        if (match && match[1]) {
          try {
            const result = JSON.parse(match[1].trim());
            return res.json({ success: true, patternId: id, result });
          } catch (parseErr: any) {
            return res.status(500).json({ error: "Failed to parse JSON result from script", raw: stdout });
          }
        }

        return res.status(500).json({ error: "Script did not return expected JSON result", raw: stdout, stderr });
      });
    } catch (err: any) {
      try {
        if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
      } catch (_) {}
      res.status(500).json({ error: err.message || "Failed to analyze pattern" });
    }
  });

  // Batch pattern analysis endpoint
  app.post("/api/seamless/analyze-batch", async (req, res) => {
    const { patterns } = req.body;
    if (!Array.isArray(patterns) || patterns.length === 0) {
      return res.status(400).json({ error: "patterns must be a non-empty array" });
    }

    const pyCheck = await ensurePythonDependencies();
    if (!pyCheck.ready) {
      return res.status(503).json({ error: pyCheck.error });
    }

    const batchDir = path.join(process.cwd(), "temp_patterns", `batch_${Date.now()}`);
    fs.mkdirSync(batchDir, { recursive: true });

    try {
      const fileMap: { [filename: string]: string } = {};
      let validCount = 0;

      for (let i = 0; i < patterns.length; i++) {
        const p = patterns[i];
        if (!p || !p.imageUrl || typeof p.imageUrl !== "string") {
          continue;
        }

        const safeName = `${String(i + 1).padStart(3, "0")}_${(p.name || p.motif || p.id || "pattern").replace(/[^a-zA-Z0-9_-]/g, "_")}.png`;
        const filePath = path.join(batchDir, safeName);
        fileMap[safeName] = p.id;

        try {
          if (p.imageUrl.startsWith("data:")) {
            const b64 = p.imageUrl.replace(/^data:image\/\w+;base64,/, "");
            fs.writeFileSync(filePath, Buffer.from(b64, "base64"));
            validCount++;
          } else if (p.imageUrl.startsWith("http://") || p.imageUrl.startsWith("https://")) {
            const response = await fetch(p.imageUrl);
            if (response.ok) {
              const buf = await response.arrayBuffer();
              fs.writeFileSync(filePath, Buffer.from(buf));
              validCount++;
            }
          } else {
            fs.writeFileSync(filePath, Buffer.from(p.imageUrl, "base64"));
            validCount++;
          }
        } catch (imgErr) {
          console.warn(`Could not save pattern ${safeName} for batch:`, imgErr);
        }
      }

      if (validCount === 0) {
        fs.rmSync(batchDir, { recursive: true, force: true });
        return res.status(400).json({ error: "Failed to load any valid images for analysis" });
      }

      const outputJsonPath = path.join(batchDir, "results.json");
      const scriptPath = path.join(process.cwd(), "scripts", "seamless_detector.py");

      const pythonProcess = spawn("python3", [
        scriptPath,
        "--input_folder",
        batchDir,
        "--output_json",
        outputJsonPath,
        "--include_base64",
      ]);

      let stdout = "";
      let stderr = "";
      let isResolved = false;

      // 4 minute timeout for batch
      const timeoutId = setTimeout(() => {
        if (!isResolved) {
          isResolved = true;
          try { pythonProcess.kill("SIGKILL"); } catch (_) {}
          try { fs.rmSync(batchDir, { recursive: true, force: true }); } catch (_) {}
          res.status(504).json({ error: "Batch analysis timeout (exceeded 4 min). Individual processing is recommended." });
        }
      }, 240000);

      pythonProcess.stdout.on("data", (data) => {
        stdout += data.toString();
      });

      pythonProcess.stderr.on("data", (data) => {
        stderr += data.toString();
      });

      pythonProcess.on("close", (code) => {
        if (isResolved) return;
        isResolved = true;
        clearTimeout(timeoutId);

        if (code !== 0 && !fs.existsSync(outputJsonPath)) {
          fs.rmSync(batchDir, { recursive: true, force: true });
          return res.status(500).json({ 
            error: stderr.trim() || `Batch script failed with exit code ${code}` 
          });
        }

        try {
          const raw = fs.readFileSync(outputJsonPath, "utf-8");
          const data = JSON.parse(raw);

          const mappedResults = (data.results || []).map((r: any) => ({
            ...r,
            patternId: fileMap[r.file] || null,
          }));

          fs.rmSync(batchDir, { recursive: true, force: true });

          return res.json({
            success: true,
            total_processed: data.total_processed,
            seamless_count: data.seamless_count,
            results: mappedResults,
          });
        } catch (err: any) {
          fs.rmSync(batchDir, { recursive: true, force: true });
          return res.status(500).json({ error: "Error reading analysis results: " + err.message });
        }
      });
    } catch (err: any) {
      try { fs.rmSync(batchDir, { recursive: true, force: true }); } catch (_) {}
      res.status(500).json({ error: err.message || "Batch execution error" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
