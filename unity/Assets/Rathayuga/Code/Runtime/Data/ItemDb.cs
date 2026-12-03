using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Data
{
    /// <summary>One item of game/items/items.json (doc 10).</summary>
    public sealed class ItemDef
    {
        public string Id;
        public string Name;
        /// <summary>"bow", "arrow", "melee", "food", "material" ...</summary>
        public string Kind;
        /// <summary>Where it is carried: "back", "hand", "quiver", "bag", "upper" ... (items.json units.slot_to_doc01 / other_slots).</summary>
        public string Slot;
        /// <summary>Price in nishka for Unit pieces. Null = cannot be bought (mission or story item).</summary>
        public double? PriceNishka;
        /// <summary>How many pieces one price buys (arrows come in 20).</summary>
        public int Unit = 1;
        /// <summary>First chapter the item is in the world or a shop.</summary>
        public int Chapter = 1;
        public bool Sellable;
        /// <summary>Shop ids (shop_...) that sell it.</summary>
        public IReadOnlyList<string> Shops = Array.Empty<string>();
        /// <summary>Hero ids that may use it (p_sainik, p_bhanu, p_vasanti).</summary>
        public IReadOnlyList<string> Heroes = Array.Empty<string>();
        /// <summary>Bag stack group ("food", "tool" ...) or null.</summary>
        public string BagGroup;
        /// <summary>"Same as" alias: this id is SameAsCount pieces of SameAsItem (e.g. 20 reed arrows). Null if none.</summary>
        public string SameAsItem;
        public int SameAsCount;
        /// <summary>Stats object as in the file (skill, damage, durability ...). Never null.</summary>
        public JObject Stats;
        /// <summary>The full JSON entry (shared: do not change).</summary>
        public JObject Raw;

        /// <summary>Items that must be owned before this one can be used (requires.items), may be empty.</summary>
        public IReadOnlyList<string> RequiresItems = Array.Empty<string>();
        /// <summary>Crafting recipe: item id -> count (craft.needs). Empty when it cannot be crafted.</summary>
        public IReadOnlyDictionary<string, int> CraftNeeds = new Dictionary<string, int>();
        /// <summary>How many pieces one craft makes.</summary>
        public int CraftMakes;

        public bool CanBuy => PriceNishka.HasValue;
        public bool IsCraftable => CraftNeeds.Count > 0;
        public override string ToString() => Id;
    }

    /// <summary>One shop type of items.json "shops".</summary>
    public sealed class ShopDef
    {
        public string Id;
        public string Name;
        /// <summary>Ambient roster id of the keeper ("s_karmara"), or "none".</summary>
        public string Keeper;
        /// <summary>Settlement kinds that have this shop ("capital", "town" ...).</summary>
        public IReadOnlyList<string> SettlementKinds = Array.Empty<string>();
        public int Chapter = 1;
        /// <summary>Opening hours [from, to) in game hours.</summary>
        public int OpenHour;
        public int CloseHour = 24;
        public IReadOnlyList<string> SellsKinds = Array.Empty<string>();
        public IReadOnlyList<string> BuysKinds = Array.Empty<string>();
        public JObject Raw;

        /// <summary>True when the shop is open at this game hour (0..24). Hours that wrap past midnight work too.</summary>
        public bool IsOpenAt(double hour)
        {
            if (OpenHour == CloseHour) return true;
            if (OpenHour < CloseHour) return hour >= OpenHour && hour < CloseHour;
            return hour >= OpenHour || hour < CloseHour;
        }

        public override string ToString() => Id;
    }

    /// <summary>
    /// Read-only database of game/items/items.json: items, shops and the price rules.
    /// Load once at boot: ItemDb.Load(data).
    /// </summary>
    public sealed class ItemDb
    {
        public const string File = "items/items.json";

        private readonly Dictionary<string, ItemDef> _items = new Dictionary<string, ItemDef>(StringComparer.Ordinal);
        private readonly Dictionary<string, ShopDef> _shops = new Dictionary<string, ShopDef>(StringComparer.Ordinal);
        private readonly List<ItemDef> _itemList = new List<ItemDef>();
        private readonly List<ShopDef> _shopList = new List<ShopDef>();

        /// <summary>The "price_rules" object (market and settlement factors ...). Shared: do not change.</summary>
        public JObject PriceRules { get; private set; }

        /// <summary>Items in file order.</summary>
        public IReadOnlyList<ItemDef> Items => _itemList;

        /// <summary>Shops in file order.</summary>
        public IReadOnlyList<ShopDef> Shops => _shopList;

        public int Count => _itemList.Count;

        public static ItemDb Load(GameData data) => FromJson(data.LoadObject(File));

        public static ItemDb FromJson(JObject root)
        {
            var db = new ItemDb();
            db.PriceRules = DataJson.Obj(root, "price_rules") ?? new JObject();

            foreach (JToken t in DataJson.RequireArr(root, "items", File))
            {
                if (!(t is JObject o)) continue;
                var it = new ItemDef
                {
                    Id = DataJson.RequireStr(o, "id", File),
                    Name = DataJson.Str(o, "name", ""),
                    Kind = DataJson.Str(o, "kind", ""),
                    Slot = DataJson.Str(o, "slot", "none"),
                    PriceNishka = DataJson.NumOrNull(o, "price_nishka"),
                    Unit = Math.Max(1, DataJson.Int(o, "unit", 1)),
                    Chapter = DataJson.Int(o, "chapter", 1),
                    Sellable = DataJson.Bool(o, "sellable"),
                    Shops = DataJson.StrList(o, "shops"),
                    Heroes = DataJson.StrList(o, "heroes"),
                    BagGroup = DataJson.Str(o, "bag_group"),
                    Stats = DataJson.Obj(o, "stats") ?? new JObject(),
                    Raw = o,
                };
                JObject same = DataJson.Obj(o, "same_as");
                if (same != null)
                {
                    it.SameAsItem = DataJson.Str(same, "item");
                    it.SameAsCount = Math.Max(1, DataJson.Int(same, "count", 1));
                }
                JObject req = DataJson.Obj(o, "requires");
                if (req != null) it.RequiresItems = DataJson.StrList(req, "items");
                JObject craft = DataJson.Obj(o, "craft");
                if (craft != null)
                {
                    var needs = new Dictionary<string, int>(StringComparer.Ordinal);
                    JObject n = DataJson.Obj(craft, "needs");
                    if (n != null)
                        foreach (JProperty p in n.Properties()) needs[p.Name] = DataJson.Int(n, p.Name, 1);
                    it.CraftNeeds = needs;
                    it.CraftMakes = Math.Max(1, DataJson.Int(craft, "makes", 1));
                }
                DataJson.AddUnique(db._items, it.Id, it, File);
                db._itemList.Add(it);
            }

            foreach (JToken t in DataJson.Arr(root, "shops"))
            {
                if (!(t is JObject o)) continue;
                var shop = new ShopDef
                {
                    Id = DataJson.RequireStr(o, "id", File),
                    Name = DataJson.Str(o, "name", ""),
                    Keeper = DataJson.Str(o, "keeper", "none"),
                    SettlementKinds = DataJson.StrList(o, "settlement_kinds"),
                    Chapter = DataJson.Int(o, "chapter", 1),
                    SellsKinds = DataJson.StrList(o, "sells_kinds"),
                    BuysKinds = DataJson.StrList(o, "buys_kinds"),
                    Raw = o,
                };
                IReadOnlyList<int> hours = DataJson.IntList(o, "hours");
                if (hours.Count >= 2)
                {
                    shop.OpenHour = hours[0];
                    shop.CloseHour = hours[1];
                }
                DataJson.AddUnique(db._shops, shop.Id, shop, File);
                db._shopList.Add(shop);
            }
            return db;
        }

        public bool Contains(string itemId) => itemId != null && _items.ContainsKey(itemId);

        public bool TryGet(string itemId, out ItemDef item)
        {
            item = null;
            return itemId != null && _items.TryGetValue(itemId, out item);
        }

        /// <summary>The item, or KeyNotFoundException with the id in the message.</summary>
        public ItemDef Get(string itemId)
        {
            if (TryGet(itemId, out ItemDef it)) return it;
            throw new KeyNotFoundException("Unknown item id: " + itemId);
        }

        public bool TryGetShop(string shopId, out ShopDef shop)
        {
            shop = null;
            return shopId != null && _shops.TryGetValue(shopId, out shop);
        }

        /// <summary>All items of one kind ("bow", "arrow" ...), in file order.</summary>
        public List<ItemDef> OfKind(string kind)
        {
            var list = new List<ItemDef>();
            foreach (ItemDef it in _itemList)
                if (it.Kind == kind) list.Add(it);
            return list;
        }

        /// <summary>
        /// Follows "same_as" to the base item: "item_reed_arrows_20" -> ("item_arrow_reed", 20).
        /// An item without same_as gives itself and 1.
        /// </summary>
        public (string itemId, int count) Resolve(string itemId)
        {
            int count = 1;
            string id = itemId;
            for (int guard = 0; guard < 8 && TryGet(id, out ItemDef it) && it.SameAsItem != null; guard++)
            {
                count *= it.SameAsCount;
                id = it.SameAsItem;
            }
            return (id, count);
        }

        /// <summary>
        /// Shop price of ONE piece in nishka (price / unit), times the factors of price_rules:
        /// market ("cheap", "normal", "dear"), settlement kind and the keeper's dharma.
        /// Null when the item cannot be bought. Unknown factor names count as 1.
        /// </summary>
        public double? BuyPricePerPiece(string itemId, string market = "normal", string settlementKind = null, string dharma = null)
        {
            if (!TryGet(itemId, out ItemDef it) || !it.PriceNishka.HasValue) return null;
            double p = it.PriceNishka.Value / it.Unit;
            p *= Factor("market_factor", market);
            p *= Factor("settlement_factor", settlementKind);
            p *= Factor("dharma_factor", dharma);
            return p;
        }

        /// <summary>The sell ratio (a shop pays this share of the price): price_rules.sell_ratio (or sell_ratio_used).</summary>
        public double SellRatio(bool used) => DataJson.Num(PriceRules, used ? "sell_ratio_used" : "sell_ratio", used ? 0.5 : 0.7);

        private double Factor(string table, string name)
        {
            if (name == null) return 1.0;
            JObject t = DataJson.Obj(PriceRules, table);
            return t != null && t[name] != null ? DataJson.Num(t, name, 1.0) : 1.0;
        }
    }
}
