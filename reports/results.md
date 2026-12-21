# Pooled results

**English** · [简体中文](results.zh-CN.md) · [Method](../benchmarks/README.md)

Generated with `npm run --silent report -- --lang=en`. FPS is the interval count divided by total duration. The 1% low uses the slowest 1% of pooled intervals in each row.

## Seven-character menu · Historical data

| Group | Intervals | Seconds | Submit FPS | Display FPS | Clash FPS | P95 ms | 1% low | Over 100 ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Original | 723 | 65.46 | 21.16 | 11.05 | — | 133.65 | 5.99 | 338 |
| Replace 3D only | 752 | 65.41 | 22.83 | 11.50 | — | 150.36 | 5.84 | 236 |
| New 3D + direct rAF | 1775 | 65.51 | 27.19 | 27.10 | — | 50.12 | 13.81 | 1 |
| Old 3D + buffered rAF | 2806 | 65.49 | 42.86 | 42.85 | — | 33.41 | 25.91 | 0 |
| New 3D + buffered rAF | 3107 | 65.47 | 47.50 | 47.45 | — | 33.41 | 27.76 | 0 |
| Reverse order | 6232 | 131.50 | 47.41 | 47.39 | — | 33.41 | 26.19 | 0 |

## Two-player matches · Historical data

| Group | Intervals | Seconds | Submit FPS | Display FPS | Clash FPS | P95 ms | 1% low | Over 100 ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Before | 6002 | 350.71 | 17.13 | 17.11 | 16.94 | 83.53 | 9.08 | 66 |
| First | 14886 | 348.10 | 42.84 | 42.76 | 41.13 | 33.41 | 19.39 | 0 |
| Repeat | 15221 | 347.85 | 43.84 | 43.76 | 42.05 | 33.41 | 19.32 | 0 |
| Warm | 13768 | 347.90 | 39.66 | 39.57 | 38.61 | 33.41 | 18.65 | 0 |
| Fresh start | 15080 | 347.57 | 43.47 | 43.39 | 41.35 | 33.41 | 19.23 | 0 |
| After, pooled | 58955 | 1391.43 | 42.45 | 42.37 | 40.79 | 33.41 | 19.10 | 0 |

### Individual matches

| Group | Intervals | Seconds | Submit FPS | Display FPS | Clash FPS | P95 ms | 1% low | Over 100 ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Before · Cat pair · Color | 1894 | 98.04 | 19.34 | 19.32 | 19.40 | 66.83 | 10.83 | 5 |
| Before · Sheep pair · Color | 1211 | 76.95 | 15.76 | 15.74 | 14.64 | 83.53 | 8.65 | 24 |
| Before · Sheep pair · Green | 1163 | 77.54 | 15.01 | 15.00 | 14.31 | 83.53 | 8.26 | 36 |
| Before · Cat pair · Green | 1734 | 98.19 | 17.67 | 17.66 | 17.73 | 66.83 | 11.71 | 1 |
| First · Cat pair · Color | 4486 | 97.40 | 46.12 | 46.06 | 44.93 | 33.41 | 25.65 | 0 |
| First · Sheep pair · Color | 3450 | 76.45 | 45.23 | 45.13 | 42.17 | 33.41 | 26.52 | 0 |
| First · Sheep pair · Green | 2675 | 76.73 | 34.91 | 34.86 | 32.08 | 50.12 | 18.16 | 0 |
| First · Cat pair · Green | 4275 | 97.52 | 43.94 | 43.84 | 42.57 | 33.41 | 20.27 | 0 |
| Repeat · Cat pair · Color | 4498 | 97.35 | 46.32 | 46.20 | 45.16 | 33.41 | 23.42 | 0 |
| Repeat · Sheep pair · Color | 3477 | 76.45 | 45.55 | 45.48 | 42.63 | 33.41 | 24.65 | 0 |
| Repeat · Sheep pair · Green | 2979 | 76.65 | 38.91 | 38.86 | 35.96 | 33.41 | 18.90 | 0 |
| Repeat · Cat pair · Green | 4267 | 97.40 | 43.89 | 43.81 | 42.54 | 33.41 | 19.21 | 0 |
| Warm · Cat pair · Color | 4443 | 97.33 | 45.82 | 45.65 | 44.20 | 33.41 | 20.56 | 0 |
| Warm · Sheep pair · Color | 2481 | 76.65 | 32.40 | 32.37 | 30.50 | 50.12 | 18.03 | 0 |
| Warm · Sheep pair · Green | 2540 | 76.52 | 33.22 | 33.20 | 31.22 | 50.12 | 18.53 | 0 |
| Warm · Cat pair · Green | 4304 | 97.40 | 44.28 | 44.19 | 43.17 | 33.41 | 21.07 | 0 |
| Fresh start · Cat pair · Color | 4476 | 97.33 | 46.12 | 45.99 | 44.72 | 33.41 | 24.49 | 0 |
| Fresh start · Sheep pair · Color | 3449 | 76.38 | 45.21 | 45.15 | 42.11 | 33.41 | 23.81 | 0 |
| Fresh start · Sheep pair · Green | 2772 | 76.42 | 36.32 | 36.27 | 33.60 | 50.12 | 18.22 | 0 |
| Fresh start · Cat pair · Green | 4383 | 97.43 | 45.08 | 44.98 | 42.57 | 33.41 | 19.95 | 0 |

## Mono3D · RG · Display

Direct → buffered, in FPS. Combined rates pool all intervals across both runs.

| Workload | ABBA | BAAB | Pooled | Change |
|---|---:|---:|---:|---:|
| lines96 | 29.99 → 59.10 | 29.87 → 58.79 | 29.93 → 58.95 | 96.96% |
| lines384 | 8.51 → 13.15 | 12.57 → 18.76 | 10.55 → 15.96 | 51.24% |
| mesh1536 | 13.99 → 15.78 | 19.20 → 23.99 | 16.59 → 19.89 | 19.86% |
| mesh6144 | 9.66 → 11.26 | 17.87 → 21.86 | 13.76 → 16.57 | 20.41% |

| Group | Intervals | Seconds | Submit FPS | Display FPS | P95 ms | 1% low | Over 100 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| lines96 · direct | 954 | 31.88 | 30.06 | 29.93 | 33.41 | 17.10 | 0 |
| lines96 · buffered | 1880 | 31.89 | 59.18 | 58.95 | 16.71 | 29.16 | 0 |
| lines384 · direct | 331 | 31.38 | 10.54 | 10.55 | 133.65 | 7.04 | 168 |
| lines384 · buffered | 507 | 31.78 | 15.97 | 15.96 | 83.53 | 11.97 | 0 |
| mesh1536 · direct | 527 | 31.76 | 16.59 | 16.59 | 83.53 | 8.76 | 7 |
| mesh1536 · buffered | 633 | 31.83 | 19.90 | 19.89 | 66.83 | 10.22 | 3 |
| mesh6144 · direct | 436 | 31.68 | 13.78 | 13.76 | 116.95 | 7.30 | 97 |
| mesh6144 · buffered | 525 | 31.68 | 16.59 | 16.57 | 100.24 | 7.64 | 48 |

### RG · Display · Segments

| Group | Intervals | Seconds | Submit FPS | Display FPS | P95 ms | 1% low | Over 100 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| ABBA-01 · lines96 · direct | 240 | 7.99 | 30.43 | 30.05 | 33.41 | 14.96 | 0 |
| ABBA-02 · lines96 · buffered | 475 | 7.97 | 59.59 | 59.60 | 16.71 | 42.75 | 0 |
| ABBA-03 · lines96 · buffered | 468 | 7.99 | 58.77 | 58.60 | 16.71 | 27.21 | 0 |
| ABBA-04 · lines96 · direct | 239 | 7.99 | 29.93 | 29.93 | 33.41 | 22.45 | 0 |
| ABBA-05 · lines384 · direct | 66 | 7.80 | 8.47 | 8.46 | 133.65 | 6.65 | 62 |
| ABBA-06 · lines384 · buffered | 105 | 7.95 | 13.19 | 13.20 | 83.53 | 11.97 | 0 |
| ABBA-07 · lines384 · buffered | 104 | 7.94 | 13.11 | 13.11 | 83.53 | 11.97 | 0 |
| ABBA-08 · lines384 · direct | 67 | 7.82 | 8.56 | 8.57 | 133.65 | 6.65 | 63 |
| ABBA-09 · mesh1536 · direct | 110 | 7.95 | 13.88 | 13.83 | 83.53 | 8.55 | 3 |
| ABBA-10 · mesh1536 · buffered | 125 | 7.94 | 15.75 | 15.75 | 83.53 | 9.98 | 1 |
| ABBA-11 · mesh1536 · buffered | 126 | 7.97 | 15.82 | 15.81 | 83.53 | 9.98 | 1 |
| ABBA-12 · mesh1536 · direct | 112 | 7.92 | 14.13 | 14.14 | 83.53 | 8.55 | 3 |
| ABBA-13 · mesh6144 · direct | 78 | 7.92 | 9.85 | 9.85 | 133.65 | 6.65 | 44 |
| ABBA-14 · mesh6144 · buffered | 90 | 7.87 | 11.42 | 11.44 | 116.95 | 7.48 | 20 |
| ABBA-15 · mesh6144 · buffered | 88 | 7.94 | 11.12 | 11.09 | 116.95 | 7.48 | 28 |
| ABBA-16 · mesh6144 · direct | 75 | 7.92 | 9.52 | 9.47 | 133.65 | 7.48 | 52 |
| BAAB-01 · mesh6144 · buffered | 173 | 7.94 | 21.79 | 21.80 | 50.12 | 17.10 | 0 |
| BAAB-02 · mesh6144 · direct | 144 | 7.92 | 18.17 | 18.18 | 66.83 | 9.98 | 1 |
| BAAB-03 · mesh6144 · direct | 139 | 7.92 | 17.51 | 17.55 | 83.53 | 11.97 | 0 |
| BAAB-04 · mesh6144 · buffered | 174 | 7.94 | 21.93 | 21.93 | 50.12 | 19.95 | 0 |
| BAAB-05 · mesh1536 · buffered | 236 | 7.97 | 29.63 | 29.61 | 50.12 | 17.96 | 0 |
| BAAB-06 · mesh1536 · direct | 176 | 7.95 | 22.13 | 22.13 | 66.83 | 14.96 | 0 |
| BAAB-07 · mesh1536 · direct | 129 | 7.94 | 16.23 | 16.26 | 66.83 | 9.98 | 1 |
| BAAB-08 · mesh1536 · buffered | 146 | 7.95 | 18.37 | 18.36 | 66.83 | 9.98 | 1 |
| BAAB-09 · lines384 · buffered | 124 | 7.94 | 15.66 | 15.63 | 66.83 | 11.97 | 0 |
| BAAB-10 · lines384 · direct | 86 | 7.82 | 10.99 | 11.00 | 116.95 | 7.48 | 39 |
| BAAB-11 · lines384 · direct | 112 | 7.94 | 14.16 | 14.11 | 83.53 | 8.55 | 4 |
| BAAB-12 · lines384 · buffered | 174 | 7.95 | 21.87 | 21.88 | 50.12 | 13.30 | 0 |
| BAAB-13 · lines96 · buffered | 469 | 7.97 | 59.11 | 58.85 | 16.71 | 29.93 | 0 |
| BAAB-14 · lines96 · direct | 237 | 7.95 | 29.93 | 29.80 | 33.41 | 16.32 | 0 |
| BAAB-15 · lines96 · direct | 238 | 7.95 | 29.93 | 29.93 | 33.41 | 22.45 | 0 |
| BAAB-16 · lines96 · buffered | 468 | 7.97 | 59.23 | 58.73 | 16.71 | 29.93 | 0 |

## Mono3D · RG 2 · Display

Direct → buffered, in FPS. Combined rates pool all intervals across both runs.

| Workload | ABBA | BAAB | Pooled | Change |
|---|---:|---:|---:|---:|
| lines96 | 29.83 → 59.66 | 29.82 → 59.66 | 29.82 → 59.66 | 100.03% |
| lines384 | 13.35 → 23.90 | 13.00 → 24.10 | 13.17 → 24.00 | 82.17% |
| mesh1536 | 24.07 → 28.95 | 23.25 → 29.00 | 23.66 → 28.98 | 22.45% |
| mesh6144 | 18.25 → 22.30 | 18.75 → 22.25 | 18.50 → 22.27 | 20.43% |

| Group | Intervals | Seconds | Submit FPS | Display FPS | P95 ms | 1% low | Over 100 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| lines96 · direct | 952 | 31.92 | 29.83 | 29.82 | 33.54 | 29.81 | 0 |
| lines96 · buffered | 1905 | 31.93 | 59.67 | 59.66 | 16.76 | 59.65 | 0 |
| lines384 · direct | 417 | 31.65 | 13.17 | 13.17 | 83.84 | 9.94 | 7 |
| lines384 · buffered | 762 | 31.75 | 24.01 | 24.00 | 50.30 | 19.88 | 0 |
| mesh1536 · direct | 753 | 31.82 | 23.68 | 23.66 | 67.07 | 13.25 | 0 |
| mesh1536 · buffered | 922 | 31.82 | 29.00 | 28.98 | 33.54 | 14.91 | 0 |
| mesh6144 · direct | 587 | 31.74 | 18.50 | 18.50 | 67.08 | 11.93 | 0 |
| mesh6144 · buffered | 708 | 31.79 | 22.27 | 22.27 | 50.31 | 18.35 | 0 |

### RG 2 · Display · Segments

| Group | Intervals | Seconds | Submit FPS | Display FPS | P95 ms | 1% low | Over 100 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| ABBA-01 · lines96 · direct | 238 | 7.98 | 29.83 | 29.83 | 33.53 | 29.81 | 0 |
| ABBA-02 · lines96 · buffered | 476 | 7.98 | 59.69 | 59.66 | 16.76 | 59.65 | 0 |
| ABBA-03 · lines96 · buffered | 476 | 7.98 | 59.67 | 59.66 | 16.76 | 59.65 | 0 |
| ABBA-04 · lines96 · direct | 238 | 7.98 | 29.83 | 29.82 | 33.54 | 29.81 | 0 |
| ABBA-05 · lines384 · direct | 106 | 7.88 | 13.42 | 13.45 | 83.84 | 9.94 | 2 |
| ABBA-06 · lines384 · buffered | 189 | 7.93 | 23.86 | 23.84 | 50.29 | 19.88 | 0 |
| ABBA-07 · lines384 · buffered | 190 | 7.93 | 23.96 | 23.96 | 50.30 | 19.88 | 0 |
| ABBA-08 · lines384 · direct | 105 | 7.93 | 13.23 | 13.24 | 83.84 | 9.94 | 2 |
| ABBA-09 · mesh1536 · direct | 187 | 7.95 | 23.53 | 23.53 | 67.06 | 14.91 | 0 |
| ABBA-10 · mesh1536 · buffered | 231 | 7.98 | 29.03 | 28.95 | 33.54 | 14.91 | 0 |
| ABBA-11 · mesh1536 · buffered | 231 | 7.98 | 28.98 | 28.95 | 33.54 | 14.91 | 0 |
| ABBA-12 · mesh1536 · direct | 196 | 7.96 | 24.56 | 24.61 | 67.07 | 13.25 | 0 |
| ABBA-13 · mesh6144 · direct | 143 | 7.93 | 18.03 | 18.03 | 83.82 | 11.93 | 0 |
| ABBA-14 · mesh6144 · buffered | 177 | 7.93 | 22.31 | 22.32 | 50.31 | 17.04 | 0 |
| ABBA-15 · mesh6144 · buffered | 177 | 7.95 | 22.25 | 22.27 | 50.30 | 19.88 | 0 |
| ABBA-16 · mesh6144 · direct | 147 | 7.96 | 18.47 | 18.46 | 67.07 | 11.93 | 0 |
| BAAB-01 · mesh6144 · buffered | 177 | 7.96 | 22.24 | 22.23 | 50.31 | 17.04 | 0 |
| BAAB-02 · mesh6144 · direct | 151 | 7.93 | 19.05 | 19.04 | 67.07 | 11.93 | 0 |
| BAAB-03 · mesh6144 · direct | 146 | 7.91 | 18.46 | 18.45 | 83.81 | 11.93 | 0 |
| BAAB-04 · mesh6144 · buffered | 177 | 7.95 | 22.27 | 22.27 | 50.31 | 19.87 | 0 |
| BAAB-05 · mesh1536 · buffered | 230 | 7.91 | 29.03 | 29.07 | 33.55 | 14.91 | 0 |
| BAAB-06 · mesh1536 · direct | 187 | 7.96 | 23.62 | 23.48 | 67.07 | 11.93 | 0 |
| BAAB-07 · mesh1536 · direct | 183 | 7.95 | 23.02 | 23.03 | 67.06 | 14.91 | 0 |
| BAAB-08 · mesh1536 · buffered | 230 | 7.95 | 28.98 | 28.94 | 33.54 | 14.91 | 0 |
| BAAB-09 · lines384 · buffered | 192 | 7.95 | 24.15 | 24.16 | 50.30 | 19.88 | 0 |
| BAAB-10 · lines384 · direct | 102 | 7.95 | 12.84 | 12.84 | 83.84 | 9.94 | 2 |
| BAAB-11 · lines384 · direct | 104 | 7.90 | 13.17 | 13.17 | 83.84 | 10.84 | 1 |
| BAAB-12 · lines384 · buffered | 191 | 7.95 | 24.06 | 24.04 | 50.30 | 19.88 | 0 |
| BAAB-13 · lines96 · buffered | 476 | 7.98 | 59.66 | 59.66 | 16.76 | 59.64 | 0 |
| BAAB-14 · lines96 · direct | 238 | 7.98 | 29.83 | 29.82 | 33.54 | 29.81 | 0 |
| BAAB-15 · lines96 · direct | 238 | 7.98 | 29.82 | 29.82 | 33.54 | 29.81 | 0 |
| BAAB-16 · lines96 · buffered | 477 | 8.00 | 59.66 | 59.66 | 16.76 | 59.65 | 0 |

## Mono3D · RG 2 · Window swap

SwapBuffers only. Display results exclude these windows.

Direct → buffered, in FPS. Combined rates pool all intervals across both runs.

| Workload | ABBA | BAAB | Pooled | Change |
|---|---:|---:|---:|---:|
| lines96 | 29.77 → 59.66 | 29.64 → 58.46 | 29.70 → 59.06 | 98.85% |
| lines384 | 13.85 → 24.04 | 12.18 → 19.71 | 13.02 → 21.88 | 68.08% |
| mesh1536 | 22.77 → 28.94 | 23.45 → 28.94 | 23.11 → 28.94 | 25.22% |
| mesh6144 | 18.34 → 22.14 | 18.45 → 22.22 | 18.40 → 22.18 | 20.55% |

| Group | Intervals | Seconds | Submit FPS | Window swap FPS | P95 ms | 1% low | Over 100 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| lines96 · direct | 947 | 31.88 | 29.71 | 29.70 | 34.51 | 20.73 | 0 |
| lines96 · buffered | 1885 | 31.92 | 59.19 | 59.06 | 18.19 | 30.72 | 0 |
| lines384 · direct | 412 | 31.65 | 13.02 | 13.02 | 100.41 | 8.72 | 25 |
| lines384 · buffered | 695 | 31.77 | 21.88 | 21.88 | 67.66 | 11.73 | 0 |
| mesh1536 · direct | 734 | 31.76 | 23.10 | 23.11 | 67.20 | 14.08 | 0 |
| mesh1536 · buffered | 921 | 31.82 | 28.97 | 28.94 | 34.47 | 14.80 | 0 |
| mesh6144 · direct | 584 | 31.74 | 18.39 | 18.40 | 82.41 | 11.77 | 0 |
| mesh6144 · buffered | 707 | 31.88 | 22.18 | 22.18 | 50.87 | 17.03 | 0 |

### RG 2 · Window swap · Segments

| Group | Intervals | Seconds | Submit FPS | Window swap FPS | P95 ms | 1% low | Over 100 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| ABBA-01 · lines96 · direct | 237 | 7.98 | 29.71 | 29.71 | 34.92 | 22.40 | 0 |
| ABBA-02 · lines96 · buffered | 476 | 7.98 | 59.68 | 59.66 | 18.23 | 42.94 | 0 |
| ABBA-03 · lines96 · buffered | 476 | 7.98 | 59.66 | 59.66 | 17.46 | 47.44 | 0 |
| ABBA-04 · lines96 · direct | 238 | 7.98 | 29.83 | 29.83 | 34.47 | 27.14 | 0 |
| ABBA-05 · lines384 · direct | 111 | 7.88 | 14.09 | 14.09 | 84.46 | 11.59 | 0 |
| ABBA-06 · lines384 · buffered | 192 | 7.96 | 24.11 | 24.11 | 50.63 | 18.97 | 0 |
| ABBA-07 · lines384 · buffered | 190 | 7.93 | 23.95 | 23.96 | 50.67 | 19.26 | 0 |
| ABBA-08 · lines384 · direct | 108 | 7.93 | 13.62 | 13.62 | 84.95 | 10.52 | 0 |
| ABBA-09 · mesh1536 · direct | 180 | 7.98 | 22.57 | 22.55 | 67.17 | 14.68 | 0 |
| ABBA-10 · mesh1536 · buffered | 230 | 7.95 | 28.96 | 28.94 | 35.09 | 14.79 | 0 |
| ABBA-11 · mesh1536 · buffered | 230 | 7.95 | 28.95 | 28.94 | 34.39 | 14.82 | 0 |
| ABBA-12 · mesh1536 · direct | 182 | 7.91 | 23.00 | 23.00 | 67.20 | 14.71 | 0 |
| ABBA-13 · mesh6144 · direct | 142 | 7.95 | 17.89 | 17.87 | 83.08 | 11.79 | 0 |
| ABBA-14 · mesh6144 · buffered | 176 | 7.96 | 22.11 | 22.10 | 50.96 | 16.43 | 0 |
| ABBA-15 · mesh6144 · buffered | 177 | 7.98 | 22.16 | 22.18 | 51.01 | 14.85 | 0 |
| ABBA-16 · mesh6144 · direct | 149 | 7.92 | 18.83 | 18.82 | 67.66 | 11.81 | 0 |
| BAAB-01 · mesh6144 · buffered | 177 | 7.95 | 22.27 | 22.27 | 50.84 | 18.25 | 0 |
| BAAB-02 · mesh6144 · direct | 151 | 7.95 | 18.97 | 19.00 | 67.70 | 11.89 | 0 |
| BAAB-03 · mesh6144 · direct | 142 | 7.93 | 17.88 | 17.91 | 83.10 | 11.76 | 0 |
| BAAB-04 · mesh6144 · buffered | 177 | 7.98 | 22.18 | 22.18 | 50.78 | 19.39 | 0 |
| BAAB-05 · mesh1536 · buffered | 231 | 7.98 | 29.05 | 28.94 | 34.37 | 14.81 | 0 |
| BAAB-06 · mesh1536 · direct | 183 | 7.92 | 23.04 | 23.12 | 67.54 | 12.68 | 0 |
| BAAB-07 · mesh1536 · direct | 189 | 7.95 | 23.78 | 23.78 | 67.03 | 14.66 | 0 |
| BAAB-08 · mesh1536 · buffered | 230 | 7.95 | 28.92 | 28.94 | 34.73 | 14.82 | 0 |
| BAAB-09 · lines384 · buffered | 190 | 7.95 | 23.93 | 23.91 | 50.69 | 19.06 | 0 |
| BAAB-10 · lines384 · direct | 102 | 7.93 | 12.87 | 12.86 | 85.01 | 8.52 | 5 |
| BAAB-11 · lines384 · direct | 91 | 7.92 | 11.49 | 11.50 | 101.65 | 8.59 | 20 |
| BAAB-12 · lines384 · buffered | 123 | 7.93 | 15.50 | 15.51 | 83.88 | 11.48 | 0 |
| BAAB-13 · lines96 · buffered | 470 | 7.98 | 59.01 | 58.90 | 17.93 | 30.77 | 0 |
| BAAB-14 · lines96 · direct | 236 | 7.98 | 29.58 | 29.57 | 34.49 | 19.57 | 0 |
| BAAB-15 · lines96 · direct | 236 | 7.95 | 29.70 | 29.70 | 34.36 | 21.65 | 0 |
| BAAB-16 · lines96 · buffered | 463 | 7.98 | 58.40 | 58.02 | 18.94 | 28.83 | 0 |
