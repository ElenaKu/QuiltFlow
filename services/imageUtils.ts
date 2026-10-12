/**
 * Image processing utilities for QuiltFlow AI
 */

/**
 * Creates an offset version of a seamless pattern image shifted by 50% horizontally (width/2)
 * and 50% vertically (height/2) with wrapping.
 * 
 * This shifts the 4 outer perimeter corners of the tile to meet at the exact center (+),
 * moving the outer tile seams to the center horizontal & vertical axes.
 * It is the industry standard (Photoshop Offset filter) for inspecting seam matching and repeat continuity.
 */
export const generateOffsetImage = (imageUrl: string): Promise<string> => {
  return new Promise((resolve) => {
    if (!imageUrl) {
      resolve('');
      return;
    }
    const img = new Image();
    if (!imageUrl.startsWith('data:')) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (w === 0 || h === 0) {
          resolve(imageUrl);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(imageUrl);
          return;
        }

        const halfW = Math.floor(w / 2);
        const halfH = Math.floor(h / 2);
        const remW = w - halfW;
        const remH = h - halfH;

        // Draw 4 quadrants wrapped by 50%:
        // 1. Top-Left quadrant -> Bottom-Right
        ctx.drawImage(img, 0, 0, halfW, halfH, remW, remH, halfW, halfH);
        // 2. Top-Right quadrant -> Bottom-Left
        ctx.drawImage(img, halfW, 0, remW, halfH, 0, remH, remW, halfH);
        // 3. Bottom-Left quadrant -> Top-Right
        ctx.drawImage(img, 0, halfH, halfW, remH, remW, 0, halfW, remH);
        // 4. Bottom-Right quadrant -> Top-Left
        ctx.drawImage(img, halfW, halfH, remW, remH, 0, 0, remW, remH);

        const dataUrl = canvas.toDataURL('image/png');
        resolve(dataUrl);
      } catch (err) {
        console.error("Failed to generate offset image in canvas:", err);
        resolve(imageUrl);
      }
    };
    img.onerror = (e) => {
      console.error("Failed to load image for offset:", e);
      resolve(imageUrl);
    };
    img.src = imageUrl;
  });
};

/**
 * Reverts an offset image back to standard tile alignment by applying another 50% shift.
 */
export const unoffsetImage = (imageUrl: string): Promise<string> => {
  return generateOffsetImage(imageUrl);
};

/**
 * Combines an image with a drawing mask canvas into:
 * 1. An inpaint composite image (erased/masked with clean transparency)
 * 2. A clean black-and-white binary mask image (pure white #FFFFFF = inpaint target, pure black #000000 = preserve)
 */
export const createMaskExport = (
  sourceImageUrl: string,
  maskCanvas: HTMLCanvasElement
): Promise<{ compositeDataUrl: string; maskDataUrl: string }> => {
  return new Promise((resolve) => {
    const img = new Image();
    if (!sourceImageUrl.startsWith('data:')) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || 1024;
        const h = img.naturalHeight || img.height || 1024;

        // 1. Pure binary mask (White #FFFFFF where painted, Black #000000 where untouched)
        const bMaskCanvas = document.createElement('canvas');
        bMaskCanvas.width = w;
        bMaskCanvas.height = h;
        const bCtx = bMaskCanvas.getContext('2d');
        if (bCtx) {
          // Draw user mask strokes on blank canvas (untouched pixels have alpha 0)
          bCtx.clearRect(0, 0, w, h);
          bCtx.drawImage(maskCanvas, 0, 0, w, h);

          const imgData = bCtx.getImageData(0, 0, w, h);
          const data = imgData.data;
          for (let i = 0; i < data.length; i += 4) {
            const alpha = data[i + 3];
            // If stroke exists (user painted here)
            if (alpha > 12) {
              data[i] = 255;     // White R
              data[i + 1] = 255; // White G
              data[i + 2] = 255; // White B
              data[i + 3] = 255; // Opaque
            } else {
              data[i] = 0;       // Black R
              data[i + 1] = 0;   // Black G
              data[i + 2] = 0;   // Black B
              data[i + 3] = 255; // Opaque
            }
          }
          bCtx.putImageData(imgData, 0, 0);
        }

        // 2. Composite with transparent cutouts along the erased mask
        const compCanvas = document.createElement('canvas');
        compCanvas.width = w;
        compCanvas.height = h;
        const compCtx = compCanvas.getContext('2d');
        if (compCtx) {
          compCtx.drawImage(img, 0, 0, w, h);
          // Destination-out cuts out pixels using the drawn stroke on maskCanvas
          compCtx.globalCompositeOperation = 'destination-out';
          compCtx.drawImage(maskCanvas, 0, 0, w, h);
        }

        resolve({
          compositeDataUrl: compCanvas.toDataURL('image/png'),
          maskDataUrl: bMaskCanvas.toDataURL('image/png')
        });
      } catch (err) {
        console.error("Error creating mask export:", err);
        resolve({
          compositeDataUrl: sourceImageUrl,
          maskDataUrl: maskCanvas.toDataURL('image/png')
        });
      }
    };
    img.onerror = () => {
      resolve({
        compositeDataUrl: sourceImageUrl,
        maskDataUrl: maskCanvas.toDataURL('image/png')
      });
    };
    img.src = sourceImageUrl;
  });
};
