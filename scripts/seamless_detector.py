#!/usr/bin/env python3
import argparse
import base64
import gc
import json
import os
import re
import sys
from io import BytesIO
from pathlib import Path

try:
    import numpy as np
    from PIL import Image
    from scipy.ndimage import gaussian_filter, uniform_filter
    from scipy.signal import find_peaks
except ImportError as e:
    sys.stderr.write(f"MISSING_DEPENDENCY: {str(e)}. Please ensure python3-numpy, python3-scipy, and python3-pil are installed.\n")
    sys.exit(2)

# Constants and settings (copied from original notebook cell gsQ3dpnKek3H)
MIN_PERIOD = 32
MAX_PERIOD_FRACTION = 0.50
CONFIDENCE_THRESHOLD = 0.72
DETECTION_MAX_SIZE = 1400
MAX_CANDIDATES = 16
SEAM_PASS_MAX_PERCENTILE = 95.0
SEAM_PASS_MAX_RATIO = 1.75
SEAM_REVIEW_MAX_PERCENTILE = 99.5
SEAM_REVIEW_MAX_RATIO = 3.0
SEAM_ANALYSIS_SCALES = (0.0, 1.5, 4.0)
SEAM_BAND_WIDTHS = (1, 2, 4, 8, 16, 32)
BAND_PASS_MAX_PERCENTILE = 97.5
BAND_PASS_MAX_RATIO = 2.0
BAND_REVIEW_MAX_PERCENTILE = 99.7
BAND_REVIEW_MAX_RATIO = 3.0
CORNER_PASS_MAX_PERCENTILE = 97.5
CORNER_PASS_MAX_RATIO = 1.75
CORNER_REVIEW_MAX_PERCENTILE = 99.7
CORNER_REVIEW_MAX_RATIO = 3.0
ORIGIN_SEARCH_SAMPLES = 65


def load_rgb(path):
    image = Image.open(path).convert('RGB')
    array = np.asarray(image, dtype=np.float32) / 255.0
    return image, array


def resize_for_detection(image, max_size=DETECTION_MAX_SIZE):
    height, width = image.shape[:2]
    if max(height, width) <= max_size:
        return image.copy(), 1.0, 1.0

    scale = max_size / max(height, width)
    new_width = max(32, int(round(width * scale)))
    new_height = max(32, int(round(height * scale)))

    small = Image.fromarray((image * 255).astype(np.uint8)).resize(
        (new_width, new_height),
        Image.Resampling.LANCZOS,
    )
    small = np.asarray(small, dtype=np.float32) / 255.0

    scale_x = width / new_width
    scale_y = height / new_height
    return small, scale_x, scale_y


def make_feature_map(image):
    # Combine high-frequency tone changes and edges. This prevents a large
    # flat background from dominating the periodicity measurement.
    gray = (
        0.2126 * image[..., 0]
        + 0.7152 * image[..., 1]
        + 0.0722 * image[..., 2]
    )

    sigma = max(1.0, min(gray.shape) / 350.0)
    high_pass = gray - gaussian_filter(gray, sigma=sigma)
    grad_y, grad_x = np.gradient(gray)
    edges = np.hypot(grad_x, grad_y)

    feature = 0.65 * high_pass + 0.35 * edges
    feature -= feature.mean()
    feature /= feature.std() + 1e-8
    return feature.astype(np.float32)


def circular_autocorrelation(feature):
    spectrum = np.fft.fft2(feature)
    autocorrelation = np.fft.ifft2(spectrum * np.conj(spectrum)).real
    autocorrelation /= autocorrelation[0, 0] + 1e-12
    return autocorrelation.astype(np.float32)


def normalized_correlation(first, second):
    first = first.astype(np.float64, copy=False)
    second = second.astype(np.float64, copy=False)
    first = first - first.mean()
    second = second - second.mean()
    denominator = np.sqrt(np.sum(first * first) * np.sum(second * second))
    if denominator < 1e-12:
        return 0.0
    return float(np.clip(np.sum(first * second) / denominator, -1.0, 1.0))


def translation_confidence(image, feature, shift, axis):
    # Compare only the naturally overlapping regions; do not wrap pixels here.
    size = image.shape[axis]
    if shift <= 0 or shift >= size:
        return 0.0

    if axis == 1:
        image_a, image_b = image[:, :-shift], image[:, shift:]
        feature_a, feature_b = feature[:, :-shift], feature[:, shift:]
    else:
        image_a, image_b = image[:-shift, :], image[shift:, :]
        feature_a, feature_b = feature[:-shift, :], feature[shift:, :]

    rmse = float(np.sqrt(np.mean((image_a - image_b) ** 2)))
    normalized_rmse = rmse / (float(image.std()) + 1e-8)
    color_score = float(np.exp(-(normalized_rmse ** 2)))

    feature_score = max(0.0, normalized_correlation(feature_a, feature_b))
    confidence = 0.65 * feature_score + 0.35 * color_score
    return float(np.clip(confidence, 0.0, 1.0))


def find_profile_candidates(profile, min_period, max_period, max_candidates=MAX_CANDIDATES):
    min_period = max(2, int(min_period))
    max_period = min(int(max_period), len(profile) - 1)
    if max_period <= min_period:
        return []

    section = profile[min_period:max_period + 1]
    distance = max(3, min_period // 3)
    peaks, properties = find_peaks(section, prominence=0.018, distance=distance)
    peaks = peaks + min_period

    if len(peaks):
        prominences = properties['prominences']
        order = np.argsort(prominences)[::-1][:max_candidates]
        candidates = [int(peaks[index]) for index in order]
    else:
        candidates = []

    # Always include several strongest values as a fallback for soft AI repeats.
    strongest = np.argsort(section)[::-1]
    for index in strongest:
        candidate = int(index + min_period)
        if all(abs(candidate - existing) >= distance for existing in candidates):
            candidates.append(candidate)
        if len(candidates) >= max_candidates:
            break

    return sorted(set(candidates))


def detect_axis_period(
    original_image,
    original_feature,
    profile,
    axis,
    detection_scale,
    min_period,
    threshold,
    max_candidates,
):
    original_size = original_image.shape[axis]

    min_detection_period = max(3, int(round(min_period / detection_scale)))
    max_detection_period = int(
        min(
            len(profile) - 1,
            round(original_size * MAX_PERIOD_FRACTION / detection_scale),
        )
    )

    detector_candidates = find_profile_candidates(
        profile,
        min_detection_period,
        max_detection_period,
        max_candidates=max_candidates,
    )

    mapped_candidates = sorted(
        set(
            int(round(candidate * detection_scale))
            for candidate in detector_candidates
            if min_period <= int(round(candidate * detection_scale)) <= original_size // 2
        )
    )

    scored = {}
    for candidate in mapped_candidates:
        radius = max(3, int(round(candidate * 0.025)))
        lower = max(min_period, candidate - radius)
        upper = min(original_size // 2, candidate + radius)

        for refined in range(lower, upper + 1):
            if refined not in scored:
                scored[refined] = translation_confidence(
                    original_image,
                    original_feature,
                    refined,
                    axis,
                )

    if not scored:
        return {
            'period': None,
            'confidence': 0.0,
            'reliable': False,
            'candidates': [],
            'detector_period': None,
        }

    ranked = sorted(scored.items(), key=lambda item: item[1], reverse=True)
    best_period, best_confidence = ranked[0]

    if best_confidence >= threshold:
        # When the fundamental period and its multiples score almost equally,
        # prefer the smallest period that is still close to the best result.
        near_best = [
            period
            for period, score in ranked
            if score >= threshold and score >= best_confidence - 0.025
        ]
        selected_period = min(near_best)
        selected_confidence = scored[selected_period]
    else:
        selected_period = best_period
        selected_confidence = best_confidence

    top_candidates = [
        {'period': int(period), 'confidence': round(float(score), 4)}
        for period, score in ranked[:10]
    ]

    return {
        'period': int(selected_period),
        'confidence': float(selected_confidence),
        'reliable': bool(selected_confidence >= threshold),
        'candidates': top_candidates,
        'detector_period': float(selected_period / detection_scale),
    }


def detect_repeating_block(image):
    detection_image, scale_x, scale_y = resize_for_detection(
        image,
        max_size=DETECTION_MAX_SIZE,
    )

    detection_feature = make_feature_map(detection_image)
    original_feature = make_feature_map(image)
    autocorrelation = circular_autocorrelation(detection_feature)

    height, width = detection_feature.shape
    x_profile = autocorrelation[0, :width // 2 + 1]
    y_profile = autocorrelation[:height // 2 + 1, 0]

    x_result = detect_axis_period(
        image, original_feature, x_profile, axis=1,
        detection_scale=scale_x, min_period=MIN_PERIOD,
        threshold=CONFIDENCE_THRESHOLD, max_candidates=MAX_CANDIDATES,
    )
    y_result = detect_axis_period(
        image, original_feature, y_profile, axis=0,
        detection_scale=scale_y, min_period=MIN_PERIOD,
        threshold=CONFIDENCE_THRESHOLD, max_candidates=MAX_CANDIDATES,
    )

    return {
        'x': x_result,
        'y': y_result,
        'x_profile': x_profile,
        'y_profile': y_profile,
        'autocorrelation': autocorrelation,
        'scale_x': scale_x,
        'scale_y': scale_y,
    }


def create_preview_grid(tile_image, repeats=3, max_tile_preview=700):
    preview_tile = tile_image.copy()
    preview_tile.thumbnail((max_tile_preview, max_tile_preview), Image.Resampling.LANCZOS)

    grid = Image.new(
        'RGB',
        (preview_tile.width * repeats, preview_tile.height * repeats),
    )
    for row in range(repeats):
        for column in range(repeats):
            grid.paste(
                preview_tile,
                (column * preview_tile.width, row * preview_tile.height),
            )
    return grid


def boundary_difference(tile):
    array = np.asarray(tile, dtype=np.float32)
    left_right = float(np.mean(np.abs(array[:, 0] - array[:, -1])))
    top_bottom = float(np.mean(np.abs(array[0] - array[-1])))
    return left_right, top_bottom


def seam_axis_statistics(array, axis, scales=SEAM_ANALYSIS_SCALES):
    statistics = []

    for sigma in scales:
        if sigma > 0:
            filtered = gaussian_filter(
                array,
                sigma=(sigma, sigma, 0),
                mode=('wrap', 'wrap', 'nearest'),
            )
        else:
            filtered = array

        if axis == 'x':
            internal = np.mean(
                np.abs(filtered[:, 1:] - filtered[:, :-1]),
                axis=(0, 2),
            )
            seam_value = float(
                np.mean(np.abs(filtered[:, 0] - filtered[:, -1]))
            )
        else:
            internal = np.mean(
                np.abs(filtered[1:] - filtered[:-1]),
                axis=(1, 2),
            )
            seam_value = float(
                np.mean(np.abs(filtered[0] - filtered[-1]))
            )

        internal_mean = float(np.mean(internal))
        ratio = seam_value / (internal_mean + 1e-8)
        percentile = float(100.0 * np.mean(internal <= seam_value))

        statistics.append({
            'sigma': float(sigma),
            'seam_value': round(seam_value, 4),
            'internal_mean': round(internal_mean, 4),
            'ratio': round(float(ratio), 4),
            'percentile': round(percentile, 2),
        })

    return statistics


def classify_seam_axis(statistics):
    passes = all(
        item['ratio'] <= SEAM_PASS_MAX_RATIO
        and item['percentile'] <= SEAM_PASS_MAX_PERCENTILE
        for item in statistics
    )
    if passes:
        return 'PASS'

    needs_review = all(
        item['ratio'] <= SEAM_REVIEW_MAX_RATIO
        and item['percentile'] <= SEAM_REVIEW_MAX_PERCENTILE
        for item in statistics
    )
    return 'REVIEW' if needs_review else 'FAIL'


def _filtered_image(array, sigma):
    if sigma <= 0:
        return array
    return gaussian_filter(
        array,
        sigma=(sigma, sigma, 0),
        mode=('wrap', 'wrap', 'nearest'),
    )


def _axis_transition_energy(filtered, axis):
    """Return one transition-energy value per circular pixel boundary."""
    shifted = np.roll(filtered, 1, axis=1 if axis == 'x' else 0)
    difference = np.abs(filtered - shifted)
    if axis == 'x':
        return np.mean(difference, axis=(0, 2))
    return np.mean(difference, axis=(1, 2))


def seam_band_statistics(
    array,
    axis,
    scales=SEAM_ANALYSIS_SCALES,
    band_widths=SEAM_BAND_WIDTHS,
):
    """Compare a multi-pixel neighborhood of the seam with internal neighborhoods."""
    results = []

    for sigma in scales:
        filtered = _filtered_image(array, sigma)
        energy = _axis_transition_energy(filtered, axis)
        size = len(energy)

        for requested_width in band_widths:
            radius = min(int(requested_width), max(1, size // 8))
            seam_value = float(energy[0])
            local_internal = np.concatenate((
                energy[-radius:],
                energy[1:radius + 1],
            ))
            internal_mean = float(np.mean(local_internal))
            ratio = seam_value / (internal_mean + 1e-8)
            percentile = float(100.0 * np.mean(local_internal <= seam_value))

            results.append({
                'sigma': float(sigma),
                'band_width': int(radius),
                'seam_value': round(seam_value, 4),
                'internal_mean': round(internal_mean, 4),
                'ratio': round(float(ratio), 4),
                'percentile': round(percentile, 2),
            })

    return results


def classify_band_statistics(statistics):
    passes = all(
        item['ratio'] <= BAND_PASS_MAX_RATIO
        for item in statistics
    )
    if passes:
        return 'PASS'

    needs_review = all(
        item['ratio'] <= BAND_REVIEW_MAX_RATIO
        for item in statistics
    )
    return 'REVIEW' if needs_review else 'FAIL'


def corner_junction_statistics(
    array,
    scales=SEAM_ANALYSIS_SCALES,
    patch_radii=(4, 8, 16, 32),
):
    """Evaluate the junction where all four original corners meet after Offset."""
    height, width = array.shape[:2]
    offset_array = np.roll(
        array,
        shift=(height // 2, width // 2),
        axis=(0, 1),
    )
    center_y, center_x = height // 2, width // 2
    results = []

    for sigma in scales:
        filtered = _filtered_image(offset_array, sigma)
        gradient_y = np.mean(np.abs(np.diff(filtered, axis=0)), axis=2)
        gradient_x = np.mean(np.abs(np.diff(filtered, axis=1)), axis=2)

        energy = np.zeros((height, width), dtype=np.float32)
        energy[:-1, :] += gradient_y
        energy[:, :-1] += gradient_x

        for requested_radius in patch_radii:
            radius = min(
                int(requested_radius),
                max(2, min(height, width) // 10),
            )
            window_size = 2 * radius + 1
            local_energy = uniform_filter(
                energy,
                size=window_size,
                mode='reflect',
            )
            junction_value = float(local_energy[center_y, center_x])

            step = max(2, radius)
            ys = np.arange(radius, height - radius, step)
            xs = np.arange(radius, width - radius, step)
            samples = []
            for y in ys:
                for x in xs:
                    if (
                        abs(int(y) - center_y) <= 2 * radius
                        or abs(int(x) - center_x) <= 2 * radius
                    ):
                        continue
                    samples.append(float(local_energy[y, x]))

            if len(samples) < 8:
                samples = local_energy[
                    radius:height - radius or None:step,
                    radius:width - radius or None:step,
                ].ravel().tolist()

            internal = np.asarray(samples, dtype=np.float32)
            internal_mean = float(np.mean(internal)) if internal.size else 0.0
            ratio = junction_value / (internal_mean + 1e-8)
            percentile = (
                float(100.0 * np.mean(internal <= junction_value))
                if internal.size
                else 100.0
            )

            results.append({
                'sigma': float(sigma),
                'patch_radius': int(radius),
                'junction_value': round(junction_value, 4),
                'internal_mean': round(internal_mean, 4),
                'ratio': round(float(ratio), 4),
                'percentile': round(percentile, 2),
            })

    return results


def classify_corner_statistics(statistics):
    passes = all(
        item['ratio'] <= CORNER_PASS_MAX_RATIO
        and item['percentile'] <= CORNER_PASS_MAX_PERCENTILE
        for item in statistics
    )
    if passes:
        return 'PASS'

    needs_review = all(
        item['ratio'] <= CORNER_REVIEW_MAX_RATIO
        and item['percentile'] <= CORNER_REVIEW_MAX_PERCENTILE
        for item in statistics
    )
    return 'REVIEW' if needs_review else 'FAIL'


def _origin_feature_maps(array):
    gray = (
        0.2126 * array[..., 0]
        + 0.7152 * array[..., 1]
        + 0.0722 * array[..., 2]
    ).astype(np.float32)
    return (
        gray,
        gaussian_filter(gray, sigma=2.0, mode='reflect'),
        gaussian_filter(gray, sigma=5.0, mode='reflect'),
    )


def _origin_axis_cost(feature_maps, start, period, cross_start, cross_period, axis):
    """Fast multi-scale cost for selecting where a candidate tile should start."""
    if period < 3:
        return float('inf')

    values = []
    for feature in feature_maps:
        if axis == 'x':
            section = feature[
                cross_start:cross_start + cross_period,
                start:start + period,
            ]
            first, second = section[:, 0], section[:, 1]
            previous, last = section[:, -2], section[:, -1]
            baseline = float(np.mean(np.abs(np.diff(feature, axis=1))))
        else:
            section = feature[
                start:start + period,
                cross_start:cross_start + cross_period,
            ]
            first, second = section[0, :], section[1, :]
            previous, last = section[-2, :], section[-1, :]
            baseline = float(np.mean(np.abs(np.diff(feature, axis=0))))

        jump = float(np.mean(np.abs(last - first)))
        slope_gap = float(np.mean(np.abs((last - previous) - (second - first))))
        values.append((jump + 0.35 * slope_gap) / (baseline + 1e-8))

    return float(np.mean(values))


def _search_axis_origin(
    feature_maps,
    max_start,
    period,
    cross_start,
    cross_period,
    axis,
):
    if max_start <= 0:
        return 0, _origin_axis_cost(
            feature_maps, 0, period, cross_start, cross_period, axis
        )

    sample_count = min(max_start + 1, ORIGIN_SEARCH_SAMPLES)
    coarse = np.unique(
        np.rint(np.linspace(0, max_start, sample_count)).astype(int)
    )
    coarse_scores = [
        (
            int(position),
            _origin_axis_cost(
                feature_maps,
                int(position),
                period,
                cross_start,
                cross_period,
                axis,
            ),
        )
        for position in coarse
    ]
    best_position, best_score = min(coarse_scores, key=lambda item: item[1])

    spacing = max(1, int(np.ceil(max_start / max(1, sample_count - 1))))
    lower = max(0, best_position - spacing)
    upper = min(max_start, best_position + spacing)
    for position in range(lower, upper + 1):
        score = _origin_axis_cost(
            feature_maps,
            position,
            period,
            cross_start,
            cross_period,
            axis,
        )
        if score < best_score:
            best_position, best_score = position, score

    return int(best_position), float(best_score)


def find_best_tile_origin(
    array,
    tile_width,
    tile_height,
    feature_maps=None,
):
    """Use coordinate refinement to find the least conspicuous tile boundary."""
    height, width = array.shape[:2]
    max_x = max(0, width - tile_width)
    max_y = max(0, height - tile_height)
    center_x = max_x // 2
    center_y = max_y // 2
    x_start, y_start = center_x, center_y
    if feature_maps is None:
        feature_maps = _origin_feature_maps(array)

    center_x_cost = _origin_axis_cost(
        feature_maps, center_x, tile_width, center_y, tile_height, 'x'
    )
    center_y_cost = _origin_axis_cost(
        feature_maps, center_y, tile_height, center_x, tile_width, 'y'
    )
    center_cost = 0.5 * (center_x_cost + center_y_cost)

    for _ in range(2):
        x_start, _ = _search_axis_origin(
            feature_maps,
            max_x,
            tile_width,
            y_start,
            tile_height,
            'x',
        )
        y_start, _ = _search_axis_origin(
            feature_maps,
            max_y,
            tile_height,
            x_start,
            tile_width,
            'y',
        )

    selected_x_cost = _origin_axis_cost(
        feature_maps, x_start, tile_width, y_start, tile_height, 'x'
    )
    selected_y_cost = _origin_axis_cost(
        feature_maps, y_start, tile_height, x_start, tile_width, 'y'
    )
    selected_cost = 0.5 * (selected_x_cost + selected_y_cost)
    improvement = max(0.0, (center_cost - selected_cost) / (center_cost + 1e-8))

    return int(x_start), int(y_start), {
        'searched': bool(max_x > 0 or max_y > 0),
        'center_origin': [int(center_x), int(center_y)],
        'selected_origin': [int(x_start), int(y_start)],
        'center_cost': round(float(center_cost), 4),
        'selected_cost': round(float(selected_cost), 4),
        'estimated_improvement_percent': round(float(100.0 * improvement), 2),
    }


def assess_seamlessness(tile):
    """Enhanced assessment: seam lines, wide bands, and four-corner junction."""
    array = np.asarray(tile.convert('RGB'), dtype=np.float32)

    x_line_statistics = seam_axis_statistics(array, axis='x')
    y_line_statistics = seam_axis_statistics(array, axis='y')
    x_band_statistics = seam_band_statistics(array, axis='x')
    y_band_statistics = seam_band_statistics(array, axis='y')
    corner_statistics = corner_junction_statistics(array)

    x_line_flag = classify_seam_axis(x_line_statistics)
    y_line_flag = classify_seam_axis(y_line_statistics)
    x_band_flag = classify_band_statistics(x_band_statistics)
    y_band_flag = classify_band_statistics(y_band_statistics)
    corner_flag = classify_corner_statistics(corner_statistics)

    severity = {'PASS': 0, 'REVIEW': 1, 'FAIL': 2}
    x_flag = max((x_line_flag, x_band_flag), key=lambda flag: severity[flag])
    y_flag = max((y_line_flag, y_band_flag), key=lambda flag: severity[flag])
    overall_flag = max(
        (x_flag, y_flag, corner_flag),
        key=lambda flag: severity[flag],
    )

    return {
        'flag': overall_flag,
        'is_seamless': overall_flag == 'PASS',
        'x_flag': x_flag,
        'y_flag': y_flag,
        'corner_flag': corner_flag,
        'x_line_flag': x_line_flag,
        'y_line_flag': y_line_flag,
        'x_band_flag': x_band_flag,
        'y_band_flag': y_band_flag,
        'x_worst_ratio': max(
            max(item['ratio'] for item in x_line_statistics),
            max(item['ratio'] for item in x_band_statistics),
        ),
        'y_worst_ratio': max(
            max(item['ratio'] for item in y_line_statistics),
            max(item['ratio'] for item in y_band_statistics),
        ),
        'x_worst_percentile': max(
            max(item['percentile'] for item in x_line_statistics),
            max(item['percentile'] for item in x_band_statistics),
        ),
        'y_worst_percentile': max(
            max(item['percentile'] for item in y_line_statistics),
            max(item['percentile'] for item in y_band_statistics),
        ),
        'corner_worst_ratio': max(item['ratio'] for item in corner_statistics),
        'corner_worst_percentile': max(
            item['percentile'] for item in corner_statistics
        ),
        'x_line_scales': x_line_statistics,
        'y_line_scales': y_line_statistics,
        'x_bands': x_band_statistics,
        'y_bands': y_band_statistics,
        'corner_junction': corner_statistics,
    }


def _metric_score(value, pass_limit, review_limit, ideal=1.0):
    """Convert a seam metric into an intuitive 0-100 quality score."""
    value = float(value)
    if value <= ideal:
        return 100.0
    if value <= pass_limit:
        return 100.0 - 30.0 * (value - ideal) / (pass_limit - ideal)
    if value <= review_limit:
        return 70.0 - 30.0 * (value - pass_limit) / (review_limit - pass_limit)
    return max(
        0.0,
        40.0 * (1.0 - (value - review_limit) / max(review_limit, 1e-8)),
    )


def _percentile_score(value, pass_limit, review_limit, ideal=50.0):
    """Convert a seam percentile into a 0-100 quality score."""
    value = float(value)
    if value <= ideal:
        return 100.0
    if value <= pass_limit:
        return 100.0 - 30.0 * (value - ideal) / (pass_limit - ideal)
    if value <= review_limit:
        return 70.0 - 30.0 * (value - pass_limit) / (review_limit - pass_limit)
    return max(0.0, 40.0 * (100.0 - value) / max(100.0 - review_limit, 1e-8))


def seamless_percentage(seam_check):
    """
    Return a conservative seamlessness percentage.
    The weakest relevant check determines the result.
    A PASS result is approximately 70-100%.
    """
    scores = [
        _metric_score(
            seam_check['x_worst_ratio'],
            SEAM_PASS_MAX_RATIO,
            SEAM_REVIEW_MAX_RATIO,
        ),
        _metric_score(
            seam_check['y_worst_ratio'],
            SEAM_PASS_MAX_RATIO,
            SEAM_REVIEW_MAX_RATIO,
        ),
        _percentile_score(
            max(item['percentile'] for item in seam_check['x_line_scales']),
            SEAM_PASS_MAX_PERCENTILE,
            SEAM_REVIEW_MAX_PERCENTILE,
        ),
        _percentile_score(
            max(item['percentile'] for item in seam_check['y_line_scales']),
            SEAM_PASS_MAX_PERCENTILE,
            SEAM_REVIEW_MAX_PERCENTILE,
        ),
        _metric_score(
            max(item['ratio'] for item in seam_check['x_bands']),
            BAND_PASS_MAX_RATIO,
            BAND_REVIEW_MAX_RATIO,
        ),
        _metric_score(
            max(item['ratio'] for item in seam_check['y_bands']),
            BAND_PASS_MAX_RATIO,
            BAND_REVIEW_MAX_RATIO,
        ),
        _metric_score(
            seam_check['corner_worst_ratio'],
            CORNER_PASS_MAX_RATIO,
            CORNER_REVIEW_MAX_RATIO,
        ),
        _percentile_score(
            seam_check['corner_worst_percentile'],
            CORNER_PASS_MAX_PERCENTILE,
            CORNER_REVIEW_MAX_PERCENTILE,
        ),
    ]
    return round(float(min(scores)), 1)


def safe_stem(path):
    cleaned = re.sub(r'[^\w-]+', '_', Path(path).stem, flags=re.UNICODE).strip('_')
    return cleaned or 'image'


def axis_tile_sizes(full_size, period_result):
    """Return all plausible axis sizes, largest first."""
    sizes = {int(full_size)}
    reliable_periods = set()
    selected_period = period_result.get('period')

    if period_result.get('reliable') and selected_period:
        reliable_periods.add(int(selected_period))

    for candidate in period_result.get('candidates', []):
        if candidate.get('confidence', 0.0) >= CONFIDENCE_THRESHOLD:
            reliable_periods.add(int(candidate['period']))

    for period in reliable_periods:
        sizes.update(range(period, full_size + 1, period))

    return sorted(sizes, reverse=True)


def tile_size_candidates(width, height, x_result, y_result):
    """
    Build candidate tile sizes from the full image and multiples of the
    detected fundamental periods. Maximum area is tested first.
    """
    widths = axis_tile_sizes(width, x_result)
    heights = axis_tile_sizes(height, y_result)
    candidates = {(candidate_width, candidate_height)
                  for candidate_width in widths
                  for candidate_height in heights}

    return sorted(
        candidates,
        key=lambda size: (
            size[0] * size[1],
            min(size),
            max(size),
        ),
        reverse=True,
    )


def image_to_base64_data_uri(pil_image):
    buffered = BytesIO()
    pil_image.save(buffered, format="PNG")
    b64 = base64.b64encode(buffered.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{b64}"


def process_image(
    image_path,
    index,
    seamless_patterns_dir,
    source_folder_name,
    include_base64=False
):
    input_pil, input_array = load_rgb(image_path)
    analysis = detect_repeating_block(input_array)

    x_result = analysis['x']
    y_result = analysis['y']

    candidates = tile_size_candidates(
        input_pil.width,
        input_pil.height,
        x_result,
        y_result,
    )

    tile = None
    seam_check = None
    seamless_percent = 0.0
    selected_size = None
    selected_origin = None
    best_rejected_percent = 0.0
    best_rejected_check = None
    origin_feature_maps = None

    for tile_width, tile_height in candidates:
        if tile_width == input_pil.width and tile_height == input_pil.height:
            x_start, y_start = 0, 0
            candidate_tile = input_pil
        else:
            if origin_feature_maps is None:
                origin_feature_maps = _origin_feature_maps(input_array)
            x_start, y_start, _ = find_best_tile_origin(
                input_array,
                tile_width,
                tile_height,
                feature_maps=origin_feature_maps,
            )
            candidate_tile = input_pil.crop((
                x_start,
                y_start,
                x_start + tile_width,
                y_start + tile_height,
            ))

        candidate_check = assess_seamlessness(candidate_tile)
        candidate_percent = seamless_percentage(candidate_check)
        if candidate_percent > best_rejected_percent:
            best_rejected_percent = candidate_percent
            best_rejected_check = candidate_check

        if candidate_check['is_seamless']:
            tile = candidate_tile
            seam_check = candidate_check
            seamless_percent = candidate_percent
            selected_size = (tile_width, tile_height)
            selected_origin = (x_start, y_start)
            break

        if candidate_tile is not input_pil:
            candidate_tile.close()

    output_path = None
    base64_tile = None
    base64_preview_grid = None

    target_tile = tile if tile is not None else input_pil
    active_check = seam_check if seam_check is not None else (best_rejected_check or assess_seamlessness(input_pil))
    final_score = seamless_percent if tile is not None else best_rejected_percent

    if seamless_patterns_dir is not None:
        output_name = (
            f'{index:03d}_{final_score:.1f}%_'
            f'{safe_stem(source_folder_name)}_seamless.png'
        )
        output_path = seamless_patterns_dir / output_name
        target_tile.save(output_path, dpi=(300, 300))

    if include_base64:
        base64_tile = image_to_base64_data_uri(target_tile)
        grid = create_preview_grid(target_tile, repeats=3, max_tile_preview=400)
        base64_preview_grid = image_to_base64_data_uri(grid)
        grid.close()

    summary = {
        'file': Path(image_path).name,
        'status': 'OK',
        'seamless_flag': active_check['flag'] if active_check else 'FAIL',
        'is_seamless': tile is not None,
        'seamless_percent': round(float(final_score), 1),
        'selected_size': list(selected_size) if selected_size else [input_pil.width, input_pil.height],
        'selected_origin': list(selected_origin) if selected_origin else [0, 0],
        'candidates_tested': (
            candidates.index(selected_size) + 1
            if selected_size is not None
            else len(candidates)
        ),
        'output_file': output_path.name if output_path is not None else None,
        'output_path': str(output_path) if output_path is not None else None,
        'period_x': x_result.get('period'),
        'period_y': y_result.get('period'),
        'confidence_x': round(float(x_result.get('confidence', 0.0)), 3),
        'confidence_y': round(float(y_result.get('confidence', 0.0)), 3),
        'x_flag': active_check.get('x_flag'),
        'y_flag': active_check.get('y_flag'),
        'corner_flag': active_check.get('corner_flag'),
        'x_worst_ratio': round(float(active_check.get('x_worst_ratio', 0.0)), 3),
        'y_worst_ratio': round(float(active_check.get('y_worst_ratio', 0.0)), 3),
        'corner_worst_ratio': round(float(active_check.get('corner_worst_ratio', 0.0)), 3),
    }

    if include_base64:
        summary['base64_tile'] = base64_tile
        summary['base64_preview_grid'] = base64_preview_grid

    if tile is not None and tile is not input_pil:
        tile.close()
    input_pil.close()
    del analysis, input_array, input_pil, tile, origin_feature_maps
    gc.collect()
    return summary


def main():
    parser = argparse.ArgumentParser(
        description='Detect repeating patterns in images and assess seamlessness.'
    )
    parser.add_argument(
        '--input_folder', 
        type=str, 
        required=False, 
        help='Path to the folder containing input images.'
    )
    parser.add_argument(
        '--input_file',
        type=str,
        required=False,
        help='Path to a single image to process.'
    )
    parser.add_argument(
        '--output_json',
        type=str,
        required=False,
        help='Optional path to output the results as a JSON file.'
    )
    parser.add_argument(
        '--include_base64',
        action='store_true',
        help='Include base64-encoded image and preview in JSON summary.'
    )
    args = parser.parse_args()

    if not args.input_folder and not args.input_file:
        parser.error("Either --input_folder or --input_file must be specified.")

    IMAGE_PATHS = []
    if args.input_file:
        p = Path(args.input_file)
        if not p.is_file():
            raise FileNotFoundError(f"Input file not found: {args.input_file}")
        IMAGE_PATHS = [p]
        input_folder_path = p.parent
        source_folder_name = p.stem
    else:
        input_folder_path = Path(args.input_folder)
        if not input_folder_path.is_dir():
            raise FileNotFoundError(f"Input folder not found: {args.input_folder}")
        supported_extensions = {'.png', '.jpg', '.jpeg'}
        IMAGE_PATHS = sorted(
            path
            for path in input_folder_path.iterdir()
            if path.is_file() and path.suffix.lower() in supported_extensions
        )
        source_folder_name = input_folder_path.name

    if not IMAGE_PATHS:
        print(f"No images found. Supported formats: PNG, JPG, JPEG.")
        return

    SEAMLESS_PATTERNS_DIR = input_folder_path / 'seamless_patterns'
    SEAMLESS_PATTERNS_DIR.mkdir(parents=True, exist_ok=True)

    print(f'Selected images: {len(IMAGE_PATHS)}')
    summaries = []

    for index, image_path in enumerate(IMAGE_PATHS, start=1):
        print(f'Analyzing {index}/{len(IMAGE_PATHS)}: {image_path.name}')
        try:
            summary = process_image(
                image_path,
                index,
                SEAMLESS_PATTERNS_DIR,
                source_folder_name,
                include_base64=args.include_base64
            )
            summaries.append(summary)
        except Exception as error:
            summaries.append({
                'file': Path(image_path).name,
                'status': f'ERROR: {error}',
                'seamless_flag': 'ERROR',
                'is_seamless': False,
            })

    seamless_rows = [
        item for item in summaries if item.get('is_seamless') is True
    ]

    print(
        f"Finished: {sum(item.get('status') == 'OK' for item in summaries)}/"
        f"{len(IMAGE_PATHS)} files processed; "
        f"{len(seamless_rows)} saved to seamless_patterns/."
    )
    print(f'Results folder: {SEAMLESS_PATTERNS_DIR}')

    if args.output_json:
        with open(args.output_json, 'w', encoding='utf-8') as f:
            json.dump({
                'total_processed': len(IMAGE_PATHS),
                'seamless_count': len(seamless_rows),
                'results': summaries
            }, f, indent=2, ensure_ascii=False)
        print(f'Results JSON saved to {args.output_json}')
    else:
        # Also output JSON to stdout if single file with include_base64
        if args.input_file:
            print("__JSON_RESULT_START__")
            print(json.dumps(summaries[0], ensure_ascii=False))
            print("__JSON_RESULT_END__")

    gc.collect()


if __name__ == '__main__':
    main()
