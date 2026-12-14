# Sound after midnight: ASMR’s sounds, visuals and role at bedtime

**JOUR 4046 Group Capstone Project · December 2026**  
**Live site:** [https://wppannap.github.io/asmr-feasibility-test/](https://wppannap.github.io/asmr-feasibility-test/)

An interactive data-driven scrollytelling piece examining how ASMR functions at bedtime—combining global search interest, YouTube creator and upload patterns, visual lighting analysis, audio demonstrations, and interviews.

---

## Repository Structure

- `web/` — Static site deployed to GitHub Pages
  - `index.html`, `css/`, `js/` — Scrollytelling layout, D3.js / TopoJSON charts, Scrollama & GSAP animations, and audio visualizers
  - `data/` — Cleaned, aggregated JSON datasets powering the live charts (no raw scraped data or personal identifiers)
  - `audio/` & `img/` — Loudness-normalized ASMR audio clips and visual assets
- `scripts/` — Python scripts used to clean, classify, aggregate, and verify web payloads from private local raw files
- `config/` & `docs/` — Classification rules, data freeze hashes, and methodology notes

---

## Cleaned Datasets & Coding Workbooks

Raw scraped CSVs and API credentials are kept offline for privacy and platform-terms compliance. All cleaned public datasets are available below:

- **Cleaned JSON Folder (`web/data/`):** [https://github.com/wppannap/asmr-feasibility-test/tree/main/web/data](https://github.com/wppannap/asmr-feasibility-test/tree/main/web/data)
  - **Google Trends** (`trends_country_v3c.json`, 229 regions queried / 103 measurable, 2021–2026): [https://github.com/wppannap/asmr-feasibility-test/blob/main/web/data/trends_country_v3c.json](https://github.com/wppannap/asmr-feasibility-test/blob/main/web/data/trends_country_v3c.json)
  - **YouTube Creators** (`yt_creators.json`, creator concentration across major markets): [https://github.com/wppannap/asmr-feasibility-test/blob/main/web/data/yt_creators.json](https://github.com/wppannap/asmr-feasibility-test/blob/main/web/data/yt_creators.json)
  - **YouTube Video Duration Distributions** (`yt_duration.json`, sleep-titled vs. regular ASMR): [https://github.com/wppannap/asmr-feasibility-test/blob/main/web/data/yt_duration.json](https://github.com/wppannap/asmr-feasibility-test/blob/main/web/data/yt_duration.json)
  - **YouTube East Asia 24-Hour Upload Clock** (`yt_upload_clock.json`, local publish rhythms): [https://github.com/wppannap/asmr-feasibility-test/blob/main/web/data/yt_upload_clock.json](https://github.com/wppannap/asmr-feasibility-test/blob/main/web/data/yt_upload_clock.json)
  - **80-Frame Visual Sample** (`bedroom_filter_20.json`, brightness & color-temperature coding across 20 videos): [https://github.com/wppannap/asmr-feasibility-test/blob/main/web/data/bedroom_filter_20.json](https://github.com/wppannap/asmr-feasibility-test/blob/main/web/data/bedroom_filter_20.json)
- **Manual Visual & Lighting Coding Workbook (20 videos / 80 frames):** [https://docs.google.com/spreadsheets/d/1PHIPo_7KqV7O_z6SU4EllPct0QI_CjWzDcecmqhf7hY/edit?usp=sharing](https://docs.google.com/spreadsheets/d/1PHIPo_7KqV7O_z6SU4EllPct0QI_CjWzDcecmqhf7hY/edit?usp=sharing)
- **Most Replayed Peak Audit Workbook (12 sleep-aid ASMR videos):** [https://docs.google.com/spreadsheets/d/1slp5cqLz5xO9ieT84AByLgKoRkUY23i7GYrMPRjLJxw/edit?usp=sharing](https://docs.google.com/spreadsheets/d/1slp5cqLz5xO9ieT84AByLgKoRkUY23i7GYrMPRjLJxw/edit?usp=sharing)

---

## Primary Data Sources

- **Google Trends** — Weekly relative search interest for `"ASMR"` across 229 regions (Nov 2021–Oct 2026), filtered to 103 measurable regions.
- **YouTube Data API v3** — 342,423 videos across 5,205 channels, filtered in Python to isolate ASMR-labelled videos (excluding white-noise/ambient content) and tag sleep-titled tracks.
- **Original Team Coding** — 80-frame pixel-level brightness/warmth and manual framing audit (20 YouTube ASMR videos), plus a 12-video YouTube "Most Replayed" soundscape peak audit.
- **Map & Secondary Literature** — Natural Earth 1:50m world basemap (`countries-50m.json`), plus peer-reviewed studies and industry surveys (Barratt & Davis, 2015; Poerio et al., 2018; Kovacevich & Huron, 2019; Niu et al., 2022; Deezer, 2022; Hozaki et al., 2025; Seifzadeh et al., 2025; Chen, 2026; Chinese Sleep Research Society, 2026; FeedSpot, 2026). Full APA 7 references are listed in the **Sources and credits** section of the live site.
