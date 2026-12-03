using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;
using Rathayuga.Data;
using Xunit;
using Xunit.Abstractions;

namespace Rathayuga.Tests.Data
{
    /// <summary>ItemDb on the real game/items/items.json.</summary>
    public class ItemDbTests
    {
        private readonly ITestOutputHelper _out;
        public ItemDbTests(ITestOutputHelper output) { _out = output; }

        /// <summary>
        /// Item ids that mission files use but items.json does not have yet (data gaps of
        /// 2026-12-03, also failing in tests/test_items.py). The test below FAILS on any NEW
        /// missing id; these known ones are only reported. Remove an id here once items.json has it.
        /// </summary>
        private static readonly string[] KnownMissingMissionItems =
        {
            "item_comb_case", "item_garland_basket", "item_hidden_knife", "item_hunting_bow", "item_kanaka_gold",
            "item_lute", "item_prison_keys", "item_snataka_bundle", "item_wet_blanket",
        };

        [Fact]
        public void LoadsTheRealFile()
        {
            ItemDb db = TestDbs.Items;
            Assert.True(db.Count > 100, "items.json should have many items, has " + db.Count);
            Assert.NotEmpty(db.Shops);
            Assert.True(db.Contains("item_practice_bow"));
            ItemDef bow = db.Get("item_practice_bow");
            Assert.Equal("bow", bow.Kind);
            Assert.Equal("back", bow.Slot);
            Assert.False(bow.CanBuy); // price null = given in the story
            Assert.Equal("dhanus", (string)bow.Stats["skill"]);
            Assert.Throws<KeyNotFoundException>(() => db.Get("item_no_such_thing"));
            Assert.False(db.TryGet(null, out _));
        }

        [Fact]
        public void IdsAreUnique_AndFollowTheIdRule()
        {
            var seen = new HashSet<string>();
            foreach (ItemDef it in TestDbs.Items.Items)
            {
                Assert.True(seen.Add(it.Id), "duplicate item id " + it.Id);
                Assert.StartsWith("item_", it.Id);
            }
            var shops = new HashSet<string>();
            foreach (ShopDef s in TestDbs.Items.Shops) Assert.True(shops.Add(s.Id), "duplicate shop id " + s.Id);
        }

        [Fact]
        public void DuplicateIdsAreRejected()
        {
            var root = JObject.Parse("{\"items\":[{\"id\":\"item_a\"},{\"id\":\"item_a\"}]}");
            Assert.Throws<System.IO.InvalidDataException>(() => ItemDb.FromJson(root));
        }

        [Fact]
        public void CrossReferences_Resolve()
        {
            ItemDb db = TestDbs.Items;
            Roster roster = TestDbs.Roster;
            var heroes = new HashSet<string>();
            foreach (CharacterDef h in roster.Heroes()) heroes.Add(h.Id);
            var bad = new List<string>();
            foreach (ItemDef it in db.Items)
            {
                foreach (string s in it.Shops) if (!db.TryGetShop(s, out _)) bad.Add(it.Id + " -> shop " + s);
                foreach (string h in it.Heroes) if (!heroes.Contains(h)) bad.Add(it.Id + " -> hero " + h);
                if (it.SameAsItem != null && !db.Contains(it.SameAsItem)) bad.Add(it.Id + " -> same_as " + it.SameAsItem);
                foreach (string r in it.RequiresItems) if (!db.Contains(r)) bad.Add(it.Id + " -> requires " + r);
                foreach (string n in it.CraftNeeds.Keys) if (!db.Contains(n)) bad.Add(it.Id + " -> craft needs " + n);
            }
            foreach (ShopDef s in db.Shops)
                if (s.Keeper != "none" && !roster.IsAmbient(s.Keeper)) bad.Add(s.Id + " -> keeper " + s.Keeper);
            Assert.True(bad.Count == 0, "unknown ids: " + TestDbs.Join(bad));
        }

        [Fact]
        public void MissionItemIds_ExistInItemDb()
        {
            ItemDb db = TestDbs.Items;
            var used = new Dictionary<string, string>(); // item id -> first mission file
            foreach ((string file, JObject json) in TestDbs.Missions())
                CollectItemIds(json, file, used);
            Assert.NotEmpty(used);

            var missing = new List<string>();
            foreach (string id in used.Keys) if (!db.Contains(id)) missing.Add(id);
            var known = new HashSet<string>(KnownMissingMissionItems);
            var newMissing = missing.FindAll(id => !known.Contains(id));

            _out.WriteLine(used.Count + " item ids used by missions; " + missing.Count + " not in items.json yet.");
            foreach (string id in missing) _out.WriteLine("  missing: " + id + " (first used in " + used[id] + ")");
            foreach (string id in KnownMissingMissionItems)
                if (db.Contains(id)) _out.WriteLine("  fixed now, remove from the known list: " + id);

            Assert.True(newMissing.Count == 0,
                "Mission files use item ids that items.json does not have: "
                + TestDbs.Join(newMissing.ConvertAll(id => id + " (" + used[id] + ")")));
        }

        // Every text value "item_..." anywhere in a mission (item, target, loadout, items, needs_item ...).
        private static void CollectItemIds(JToken t, string file, Dictionary<string, string> used)
        {
            if (t is JValue v && v.Type == JTokenType.String)
            {
                string s = (string)v;
                if (s.StartsWith("item_", StringComparison.Ordinal) && !used.ContainsKey(s)) used[s] = file;
                return;
            }
            foreach (JToken c in t.Children()) CollectItemIds(c is JProperty p ? p.Value : c, file, used);
        }

        [Fact]
        public void SameAs_Resolves_ToBaseItemAndCount()
        {
            ItemDb db = TestDbs.Items;
            ItemDef reed20 = db.Get("item_reed_arrows_20");
            Assert.Equal("item_arrow_reed", reed20.SameAsItem);
            Assert.Equal(("item_arrow_reed", 20), db.Resolve("item_reed_arrows_20"));
            Assert.Equal(("item_practice_bow", 1), db.Resolve("item_practice_bow"));
        }

        [Fact]
        public void Prices_UseUnitAndFactors()
        {
            ItemDb db = TestDbs.Items;
            ItemDef buyable = db.Items[0];
            foreach (ItemDef it in db.Items) { if (it.CanBuy && it.Unit > 1) { buyable = it; break; } }
            Assert.True(buyable.CanBuy);
            double perPiece = buyable.PriceNishka.Value / buyable.Unit;
            Assert.Equal(perPiece, db.BuyPricePerPiece(buyable.Id).Value, 9);
            double dear = (double)db.PriceRules["market_factor"]["dear"];
            Assert.Equal(perPiece * dear, db.BuyPricePerPiece(buyable.Id, "dear").Value, 9);
            Assert.Equal(perPiece, db.BuyPricePerPiece(buyable.Id, "normal", "no_such_kind").Value, 9);
            Assert.Null(db.BuyPricePerPiece("item_practice_bow"));
            Assert.Equal(0.7, db.SellRatio(false), 9);
        }

        [Fact]
        public void ShopHours_Work_AlsoPastMidnight()
        {
            var s = new ShopDef { OpenHour = 6, CloseHour = 20 };
            Assert.True(s.IsOpenAt(6));
            Assert.True(s.IsOpenAt(19.9));
            Assert.False(s.IsOpenAt(20));
            Assert.False(s.IsOpenAt(3));
            var night = new ShopDef { OpenHour = 18, CloseHour = 2 };
            Assert.True(night.IsOpenAt(23));
            Assert.True(night.IsOpenAt(1));
            Assert.False(night.IsOpenAt(12));
            Assert.True(TestDbs.Items.TryGetShop("shop_smith", out ShopDef smith));
            Assert.True(smith.IsOpenAt(12));
        }
    }
}
