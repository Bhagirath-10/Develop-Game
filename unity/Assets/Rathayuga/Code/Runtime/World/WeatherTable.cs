using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Data;

namespace Rathayuga.World
{
    /// <summary>One ritu season of weather.json "seasons".</summary>
    public sealed class SeasonDef
    {
        public string Id;
        public int Order;
        /// <summary>English name ("Spring").</summary>
        public string NameEn;
        /// <summary>Sunrise and sunset in minutes after midnight.</summary>
        public int SunriseMin, SunsetMin;
        /// <summary>"normal", "dry", "flood" ...</summary>
        public string Rivers;
        public JObject Raw;
        public override string ToString() => Id;
    }

    /// <summary>One kind of weather (weather.json "weather_kinds").</summary>
    public sealed class WeatherKindDef
    {
        public string Id;
        public string Name;
        /// <summary>Game hours [from, to) when this kind can be active; null = any time. From &gt; to wraps past midnight.</summary>
        public int? FromHour, ToHour;
        /// <summary>The kind used instead outside those hours, or null.</summary>
        public string Fallback;
        public double VisibilityM;
        public double WindMinMs, WindMaxMs;
        public double AiSight = 1, AiHearing = 1;
        public double SunLight = 1;
        public double PeopleOutside = 1;
        public double TempShiftC;
        public double WetnessPerGameMin;
        public string SoundBank;
        public JObject Raw;

        /// <summary>True when this kind may be active at a game hour (0..24).</summary>
        public bool AllowedAt(double hour)
        {
            if (!FromHour.HasValue || !ToHour.HasValue) return true;
            double h = hour % 24.0;
            if (h < 0) h += 24.0;
            int f = FromHour.Value, t = ToHour.Value;
            if (f == t) return true;
            return f < t ? (h >= f && h < t) : (h >= f || h < t);
        }

        public override string ToString() => Id;
    }

    /// <summary>The climate of one region in one season.</summary>
    public sealed class RegionSeasonClimate
    {
        /// <summary>Lowest (at 05:00) and highest (at 14:30) temperature on a normal day, Celsius.</summary>
        public double TempLowC, TempHighC;
        /// <summary>Percent chances of each weather kind (adds up to 100).</summary>
        public WeightTable Weather = new WeightTable();
    }

    /// <summary>The climate of one region (weather.json "regions").</summary>
    public sealed class RegionClimateDef
    {
        public string RegionId;
        /// <summary>"plain", "forest", "coast", "upland" ...</summary>
        public string Climate;
        public IReadOnlyDictionary<string, RegionSeasonClimate> Seasons = new Dictionary<string, RegionSeasonClimate>();
        public override string ToString() => RegionId;
    }

    /// <summary>The season a chapter starts in (weather.json "chapters").</summary>
    public sealed class ChapterSeasonDef
    {
        public int Chapter;
        public string Season;
        /// <summary>True when the season must not change during the chapter.</summary>
        public bool Lock;
    }

    /// <summary>
    /// Read-only weather table of game/world/weather.json (doc 13): seasons, weather kinds, the
    /// climate of every region, chapter seasons, rivers and crossings. The game clock itself
    /// (GameClock in Core) reads "time" and "seasons" on its own.
    /// </summary>
    public sealed class WeatherTable
    {
        public const string File = "world/weather.json";

        private readonly List<SeasonDef> _seasons = new List<SeasonDef>();
        private readonly Dictionary<string, SeasonDef> _seasonById = new Dictionary<string, SeasonDef>(StringComparer.Ordinal);
        private readonly Dictionary<string, WeatherKindDef> _kinds = new Dictionary<string, WeatherKindDef>(StringComparer.Ordinal);
        private readonly List<WeatherKindDef> _kindList = new List<WeatherKindDef>();
        private readonly Dictionary<string, RegionClimateDef> _regions = new Dictionary<string, RegionClimateDef>(StringComparer.Ordinal);
        private readonly List<ChapterSeasonDef> _chapters = new List<ChapterSeasonDef>();

        public IReadOnlyList<SeasonDef> Seasons => _seasons;
        public IReadOnlyList<WeatherKindDef> Kinds => _kindList;
        public IEnumerable<RegionClimateDef> Regions => _regions.Values;
        public IReadOnlyList<ChapterSeasonDef> Chapters => _chapters;

        /// <summary>Mission weather presets ("smoke", "storm_far" ...). Shared: do not change.</summary>
        public JObject MissionPresets { get; private set; }

        /// <summary>River table (class, current, catchment regions). Shared: do not change.</summary>
        public JObject RiverTable { get; private set; }

        /// <summary>Ferries and fords: objects with poi, region, river, kind. Shared: do not change.</summary>
        public JArray Crossings { get; private set; }

        /// <summary>Chance (0..1) that a new pick keeps the weather it has (time.same_weather_again_percent).</summary>
        public double SameAgainChance { get; private set; } = 0.35;

        /// <summary>Game hours between weather changes [min, max] (time.weather_change_game_hours).</summary>
        public double ChangeMinHours { get; private set; } = 2;
        public double ChangeMaxHours { get; private set; } = 6;

        /// <summary>Hour of the lowest and of the highest temperature of the day.</summary>
        public double TempLowHour { get; private set; } = 5;
        public double TempHighHour { get; private set; } = 14.5;

        /// <summary>True when the file is there. Use LoadIfExists to get null instead of an error.</summary>
        public static bool FileExists(GameData data) => data.Exists(File);

        public static WeatherTable Load(GameData data) => FromJson(data.LoadObject(File));

        /// <summary>The table, or null when weather.json is not there.</summary>
        public static WeatherTable LoadIfExists(GameData data) => FileExists(data) ? Load(data) : null;

        public static WeatherTable FromJson(JObject root)
        {
            var w = new WeatherTable
            {
                MissionPresets = DataJson.Obj(root, "mission_presets") ?? new JObject(),
                RiverTable = DataJson.Obj(root, "rivers") ?? new JObject(),
                Crossings = DataJson.Arr(root, "crossings"),
            };

            JObject time = DataJson.Obj(root, "time");
            if (time != null)
            {
                w.SameAgainChance = DataJson.Num(time, "same_weather_again_percent", 35) / 100.0;
                IReadOnlyList<double> ch = DataJson.NumList(time, "weather_change_game_hours");
                if (ch.Count >= 2)
                {
                    w.ChangeMinHours = ch[0];
                    w.ChangeMaxHours = ch[1];
                }
                w.TempLowHour = DataJson.Num(time, "temp_low_hour", 5);
                w.TempHighHour = DataJson.Num(time, "temp_high_hour", 14.5);
            }

            foreach (JToken t in DataJson.RequireArr(root, "seasons", File))
            {
                if (!(t is JObject o)) continue;
                var s = new SeasonDef
                {
                    Id = DataJson.RequireStr(o, "id", File),
                    Order = DataJson.Int(o, "order"),
                    NameEn = DataJson.Str(DataJson.Obj(o, "name"), "en", ""),
                    SunriseMin = DataJson.Int(o, "sunrise_min", 360),
                    SunsetMin = DataJson.Int(o, "sunset_min", 1080),
                    Rivers = DataJson.Str(o, "rivers"),
                    Raw = o,
                };
                DataJson.AddUnique(w._seasonById, s.Id, s, File);
                w._seasons.Add(s);
            }
            w._seasons.Sort((a, b) => a.Order.CompareTo(b.Order));

            JObject kinds = DataJson.Obj(root, "weather_kinds");
            if (kinds == null) throw new System.IO.InvalidDataException("game/" + File + ": no weather_kinds.");
            foreach (JProperty p in kinds.Properties())
            {
                if (!(p.Value is JObject o)) continue;
                IReadOnlyList<int> hours = DataJson.IntList(o, "hours");
                IReadOnlyList<double> wind = DataJson.NumList(o, "wind_ms");
                var k = new WeatherKindDef
                {
                    Id = p.Name,
                    Name = DataJson.Str(o, "name", p.Name),
                    FromHour = hours.Count >= 2 ? hours[0] : (int?)null,
                    ToHour = hours.Count >= 2 ? hours[1] : (int?)null,
                    Fallback = DataJson.Str(o, "fallback"),
                    VisibilityM = DataJson.Num(o, "visibility_m", 4000),
                    WindMinMs = wind.Count > 0 ? wind[0] : 0,
                    WindMaxMs = wind.Count > 1 ? wind[1] : (wind.Count > 0 ? wind[0] : 0),
                    AiSight = DataJson.Num(o, "ai_sight", 1),
                    AiHearing = DataJson.Num(o, "ai_hearing", 1),
                    SunLight = DataJson.Num(o, "sun_light", 1),
                    PeopleOutside = DataJson.Num(o, "people_outside", 1),
                    TempShiftC = DataJson.Num(o, "temp_shift_c"),
                    WetnessPerGameMin = DataJson.Num(o, "wetness_per_game_min"),
                    SoundBank = DataJson.Str(o, "sound_bank"),
                    Raw = o,
                };
                w._kinds[k.Id] = k;
                w._kindList.Add(k);
            }

            JObject regions = DataJson.Obj(root, "regions");
            if (regions != null)
            {
                foreach (JProperty p in regions.Properties())
                {
                    if (!(p.Value is JObject o)) continue;
                    var seasons = new Dictionary<string, RegionSeasonClimate>(StringComparer.Ordinal);
                    JObject so = DataJson.Obj(o, "seasons");
                    if (so != null)
                    {
                        foreach (JProperty sp in so.Properties())
                        {
                            IReadOnlyList<double> temp = DataJson.NumList(sp.Value, "temp_c");
                            seasons[sp.Name] = new RegionSeasonClimate
                            {
                                TempLowC = temp.Count > 0 ? temp[0] : 20,
                                TempHighC = temp.Count > 1 ? temp[1] : 30,
                                Weather = WeightTable.FromJson(DataJson.Obj(sp.Value, "weather")),
                            };
                        }
                    }
                    w._regions[p.Name] = new RegionClimateDef
                    {
                        RegionId = p.Name,
                        Climate = DataJson.Str(o, "climate"),
                        Seasons = seasons,
                    };
                }
            }

            foreach (JToken t in DataJson.Arr(root, "chapters"))
            {
                w._chapters.Add(new ChapterSeasonDef
                {
                    Chapter = DataJson.Int(t, "chapter"),
                    Season = DataJson.Str(t, "season"),
                    Lock = DataJson.Bool(t, "lock"),
                });
            }
            return w;
        }

        // ------------------------------------------------------------ lookups

        public bool TryGetSeason(string id, out SeasonDef s)
        {
            s = null;
            return id != null && _seasonById.TryGetValue(id, out s);
        }

        public bool TryGetKind(string id, out WeatherKindDef k)
        {
            k = null;
            return id != null && _kinds.TryGetValue(id, out k);
        }

        public bool TryGetRegion(string regionId, out RegionClimateDef r)
        {
            r = null;
            return regionId != null && _regions.TryGetValue(regionId, out r);
        }

        /// <summary>The season a chapter starts in, or null when the file does not say.</summary>
        public ChapterSeasonDef ChapterSeason(int chapter)
        {
            foreach (ChapterSeasonDef c in _chapters)
                if (c.Chapter == chapter) return c;
            return null;
        }

        /// <summary>
        /// The weather kind that is really shown at this hour: when a kind is not allowed at that
        /// hour (fog only in the morning ...), its fallback is used (followed a few steps).
        /// </summary>
        public string ActiveKindAt(string kindId, double hour)
        {
            string id = kindId;
            for (int guard = 0; guard < 8; guard++)
            {
                if (!TryGetKind(id, out WeatherKindDef k)) return id;
                if (k.AllowedAt(hour) || k.Fallback == null) return id;
                id = k.Fallback;
            }
            return id;
        }

        /// <summary>
        /// Picks the next weather of a region in a season at a game hour (deterministic with the
        /// same IRandom). With SameAgainChance the current weather stays. Kinds that are not
        /// allowed at that hour turn into their fallback. Null when the region or season is unknown.
        /// </summary>
        public string PickWeather(string regionId, string seasonId, double hour, IRandom rng, string current = null)
        {
            if (!TryGetRegion(regionId, out RegionClimateDef r) || !r.Seasons.TryGetValue(seasonId ?? "", out RegionSeasonClimate c))
                return null;
            if (current != null && c.Weather.WeightOf(current) > 0 && rng.Chance(SameAgainChance))
                return ActiveKindAt(current, hour);
            string pick = c.Weather.Pick(rng);
            return pick == null ? null : ActiveKindAt(pick, hour);
        }

        /// <summary>Game hours until the next weather change (between ChangeMinHours and ChangeMaxHours).</summary>
        public double NextChangeHours(IRandom rng) => rng.Range(ChangeMinHours, ChangeMaxHours);

        /// <summary>
        /// Air temperature in Celsius at a game hour on a normal day: lowest at TempLowHour,
        /// highest at TempHighHour, a smooth curve in between, plus the weather kind's shift.
        /// </summary>
        public double TempC(string regionId, string seasonId, double hour, string weatherKind = null)
        {
            if (!TryGetRegion(regionId, out RegionClimateDef r) || !r.Seasons.TryGetValue(seasonId ?? "", out RegionSeasonClimate c))
                return 25;
            double h = hour % 24.0;
            if (h < 0) h += 24.0;
            double lo = TempLowHour, hi = TempHighHour;
            double t; // 0 at the coolest hour, 1 at the hottest
            if (h >= lo && h <= hi) t = (h - lo) / (hi - lo);
            else
            {
                double fall = 24.0 - (hi - lo);            // hours from hottest back to coolest
                double since = h > hi ? h - hi : h + 24.0 - hi;
                t = 1.0 - since / fall;
            }
            double smooth = 0.5 - 0.5 * Math.Cos(Math.PI * t);
            double temp = c.TempLowC + (c.TempHighC - c.TempLowC) * smooth;
            if (weatherKind != null && TryGetKind(weatherKind, out WeatherKindDef k)) temp += k.TempShiftC;
            return temp;
        }
    }
}
