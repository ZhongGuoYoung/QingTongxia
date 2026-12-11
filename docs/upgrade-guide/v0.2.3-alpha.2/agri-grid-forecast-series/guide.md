---
kind: upgrade-guide
description: "Agricultural forecast tools and grid series now use dated native grid runs instead of hourly mock forecasts and capped point series."
---

# Agricultural grid forecast series

English | [中文](guide.zh.md)

## Change

`get_weather_forecast` now queries archived grid forecasts for 1–240 hours. OTS products use the previous business day's run and other products use the current business day's run. Missing runs are reported. The chart uses each product's actual valid times, and precipitation defaults to the 3-hour `pre_ots` product. The grid point-series HTTP response no longer limits the series to 240 timestamps and includes native `series` and `product_runs` fields.

## Migration

1. If a workflow needs simulated scenario forecasts, call the business service's `/api/v1/weather/forecast` endpoint explicitly; `get_weather_forecast` now requests `source_preference=grid_forecast` from `/api/v1/weather/forecasts`.
2. Read `series[product_code]` and `product_runs[product_code]` from grid point-series responses to plot original samples and identify their issue times. Remove assumptions that every product has a value at every timestamp or shares one `forecast_run_id`.
3. For an explicit precipitation query beyond 96 hours, pass `precipitation_product: "pre_ots_12"` with `hours > 96` to `get_weather_forecast`. Label those results as 12-hour accumulations and keep them separate from default 3-hour `pre_ots` values.
4. Confirm the migration by querying a plot forecast and checking that `product_runs.tem_ots.issue_time` and `product_runs.rhu.issue_time` follow their respective dates while `valid_time` stays unchanged.
