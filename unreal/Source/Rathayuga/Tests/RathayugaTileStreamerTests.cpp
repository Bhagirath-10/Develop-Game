// Tile ring logic (RathayugaTileStreamerLogic.h): the cases of engine-tests/World/TileStreamerTests.cs, case by case.
#include "Misc/AutomationTest.h"
#include "Math/RandomStream.h"
#include "RathayugaTileStreamerLogic.h"

#if WITH_DEV_AUTOMATION_TESTS

namespace RathayugaStreamTestLocal
{
	FRathayugaWorldPos P(double X, double Y)
	{
		return FRathayugaWorldPos(X, Y);
	}

	TSet<FString> AsSet(const TArray<FString>& Ids)
	{
		TSet<FString> Out;
		for (const FString& Id : Ids)
		{
			Out.Add(Id);
		}
		return Out;
	}

	bool SameSet(const TArray<FString>& Ids, std::initializer_list<const TCHAR*> Expected)
	{
		TSet<FString> Want;
		for (const TCHAR* Id : Expected)
		{
			Want.Add(Id);
		}
		const TSet<FString> Got = AsSet(Ids);
		return Got.Num() == Want.Num() && Got.Includes(Want);
	}

	/** The test map of engine-tests (TestDbs.Map): the 16 x 16 heartland and far realms at x 18..21. */
	bool TestMapHasTile(int32 X, int32 Y)
	{
		if (X >= 0 && X < 16 && Y >= 0 && Y < 16)
		{
			return true;
		}
		if (X >= 18 && X <= 21)
		{
			return (Y >= 12 && Y <= 15) || (Y >= 6 && Y <= 9) || (Y >= 0 && Y <= 3);
		}
		return false;
	}

	FString Join(const TArray<FString>& Ids)
	{
		return FString::Join(Ids, TEXT(", "));
	}
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaStreamTiersTest, "Rathayuga.TileStreamer.Tiers",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaStreamTiersTest::RunTest(const FString& Parameters)
{
	const FRathayugaStreamTier Phone = FRathayugaStreamTier::Phone();
	const FRathayugaStreamTier Pc = FRathayugaStreamTier::Pc();
	TestEqual(TEXT("phone ring side"), Phone.RingSide(), 3);
	TestEqual(TEXT("pc ring side"), Pc.RingSide(), 5);
	TestTrue(TEXT("phone load 1.5 km"), FMath::IsNearlyEqual(Phone.LoadDistanceKm(), 1.5, 1e-9));
	TestTrue(TEXT("phone unload 1.75 km"), FMath::IsNearlyEqual(Phone.UnloadDistanceKm(), 1.75, 1e-9));
	TestTrue(TEXT("pc load 2.5 km"), FMath::IsNearlyEqual(Pc.LoadDistanceKm(), 2.5, 1e-9));
	TestTrue(TEXT("pc unload 2.75 km"), FMath::IsNearlyEqual(Pc.UnloadDistanceKm(), 2.75, 1e-9));
	TestEqual(TEXT("phone max resident"), Phone.MaxResident, 15);
	TestEqual(TEXT("pc max resident"), Pc.MaxResident, 35);
	TestEqual(TEXT("phone pins"), Phone.MaxPins, 4);
	TestEqual(TEXT("pc pins"), Pc.MaxPins, 8);
	TestEqual(TEXT("for pc"), FRathayugaStreamTier::ForPlatform(TEXT("pc")).Name, FString(TEXT("pc")));
	TestEqual(TEXT("for phone"), FRathayugaStreamTier::ForPlatform(TEXT("phone")).Name, FString(TEXT("phone")));
	TestEqual(TEXT("unknown -> phone"), FRathayugaStreamTier::ForPlatform(TEXT("console?")).Name, FString(TEXT("phone")));
	FRathayugaStreamTier Bad;
	Bad.RingRadius = 2;
	Bad.MaxResident = 10;
	Bad.MaxPins = 0;
	TestFalse(TEXT("5 x 5 ring cannot fit in 10 tiles"), Bad.IsValid());
	TestTrue(TEXT("phone valid"), Phone.IsValid());
	TestTrue(TEXT("pc valid"), Pc.IsValid());
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaStreamPhoneRingTest, "Rathayuga.TileStreamer.PhoneRing",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaStreamPhoneRingTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaStreamTestLocal;
	FRathayugaTileStreamerLogic S(FRathayugaStreamTier::Phone());
	const FRathayugaStreamPlan Plan = S.Update(P(8.7, 9.3));
	TestEqual(TEXT("player tile"), Plan.PlayerTile, FString(TEXT("t_08_09")));
	TestEqual(TEXT("9 loads"), Plan.Load.Num(), 9);
	TestTrue(TEXT("player tile first"), Plan.Load.Num() > 0 && Plan.Load[0] == TEXT("t_08_09"));
	TestTrue(TEXT("the 3 x 3 ring: ") + Join(Plan.Load), SameSet(Plan.Load,
		{TEXT("t_07_08"), TEXT("t_08_08"), TEXT("t_09_08"), TEXT("t_07_09"), TEXT("t_08_09"), TEXT("t_09_09"), TEXT("t_07_10"), TEXT("t_08_10"), TEXT("t_09_10")}));
	TestEqual(TEXT("no unloads"), Plan.Unload.Num(), 0);
	TestEqual(TEXT("9 resident"), S.ResidentCount(), 9);
	TestTrue(TEXT("standing still: nothing to do"), S.Update(P(8.71, 9.31)).IsEmpty());
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaStreamPcRingTest, "Rathayuga.TileStreamer.PcRing",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaStreamPcRingTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaStreamTestLocal;
	FRathayugaTileStreamerLogic S(FRathayugaStreamTier::Pc());
	const FRathayugaStreamPlan Plan = S.Update(P(8.5, 9.5));
	TestEqual(TEXT("25 loads"), Plan.Load.Num(), 25);
	TestTrue(TEXT("has t_06_07"), Plan.Load.Contains(TEXT("t_06_07")));
	TestTrue(TEXT("has t_10_11"), Plan.Load.Contains(TEXT("t_10_11")));
	TestFalse(TEXT("not t_11_09"), Plan.Load.Contains(TEXT("t_11_09")));
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaStreamHysteresisTest, "Rathayuga.TileStreamer.Hysteresis",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaStreamHysteresisTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaStreamTestLocal;
	FRathayugaTileStreamerLogic S(FRathayugaStreamTier::Phone());
	S.Update(P(8.5, 9.5)); // ring x 7..9, y 8..10

	// Into tile 9: ring x 8..10. Column 7 (centre 7.5) is 1.6 km away: it stays.
	const FRathayugaStreamPlan P1 = S.Update(P(9.1, 9.5));
	TestTrue(TEXT("loads column 10: ") + Join(P1.Load), SameSet(P1.Load, {TEXT("t_10_08"), TEXT("t_10_09"), TEXT("t_10_10")}));
	TestEqual(TEXT("no unloads yet"), P1.Unload.Num(), 0);
	TestTrue(TEXT("t_07_09 kept"), S.IsResident(TEXT("t_07_09")));
	TestEqual(TEXT("12 resident"), S.ResidentCount(), 12);

	// Exactly 1.75 km from the column-7 centres: still kept.
	TestEqual(TEXT("1.75 km: kept"), S.Update(P(9.25, 9.5)).Unload.Num(), 0);

	// 251 m into tile 9: column 7 goes.
	const FRathayugaStreamPlan P2 = S.Update(P(9.251, 9.5));
	TestTrue(TEXT("column 7 unloads: ") + Join(P2.Unload), SameSet(P2.Unload, {TEXT("t_07_08"), TEXT("t_07_09"), TEXT("t_07_10")}));
	TestEqual(TEXT("nothing to load"), P2.Load.Num(), 0);
	TestEqual(TEXT("9 resident"), S.ResidentCount(), 9);

	// No flicker at a tile edge.
	FRathayugaTileStreamerLogic E(FRathayugaStreamTier::Phone());
	E.Update(P(8.95, 9.5));
	int32 Loads = 0;
	int32 Unloads = 0;
	for (int32 I = 0; I < 50; ++I)
	{
		const FRathayugaStreamPlan A = E.Update(P(9.05, 9.5));
		const FRathayugaStreamPlan B = E.Update(P(8.95, 9.5));
		if (I > 0)
		{
			Loads += A.Load.Num() + B.Load.Num();
			Unloads += A.Unload.Num() + B.Unload.Num();
		}
	}
	TestEqual(TEXT("no flicker loads"), Loads, 0);
	TestEqual(TEXT("no flicker unloads"), Unloads, 0);
	TestEqual(TEXT("two rings side by side: 4 x 3"), E.ResidentCount(), 12);
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaStreamMapEdgeTest, "Rathayuga.TileStreamer.TilesNotOnTheMap",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaStreamMapEdgeTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaStreamTestLocal;
	FRathayugaTileStreamerLogic S(FRathayugaStreamTier::Phone(), &TestMapHasTile);
	const FRathayugaStreamPlan Plan = S.Update(P(0.5, 0.5));
	TestTrue(TEXT("corner: 4 tiles: ") + Join(Plan.Load), SameSet(Plan.Load, {TEXT("t_00_00"), TEXT("t_01_00"), TEXT("t_00_01"), TEXT("t_01_01")}));

	FRathayugaTileStreamerLogic Gap(FRathayugaStreamTier::Phone(), &TestMapHasTile);
	const FRathayugaStreamPlan Edge = Gap.Update(P(17.0, 13.5));
	TestTrue(TEXT("gap: only the Magadha column: ") + Join(Edge.Load), SameSet(Edge.Load, {TEXT("t_18_12"), TEXT("t_18_13"), TEXT("t_18_14")}));
	TestEqual(TEXT("player tile in the gap"), Edge.PlayerTile, FString(TEXT("t_17_13")));

	FRathayugaTileStreamerLogic Sea(FRathayugaStreamTier::Phone(), &TestMapHasTile);
	TestTrue(TEXT("at sea: nothing"), Sea.Update(P(30.5, 30.5)).IsEmpty());
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaStreamTeleportTest, "Rathayuga.TileStreamer.Teleport",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaStreamTeleportTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaStreamTestLocal;
	FRathayugaTileStreamerLogic S(FRathayugaStreamTier::Phone());
	S.Update(P(8.5, 9.5));
	const FRathayugaStreamPlan T = S.Teleport(P(3.5, 3.5));
	TestEqual(TEXT("9 unloads"), T.Unload.Num(), 9);
	TestEqual(TEXT("9 loads"), T.Load.Num(), 9);
	TestTrue(TEXT("player tile first"), T.Load.Num() > 0 && T.Load[0] == TEXT("t_03_03"));
	TestEqual(TEXT("9 resident"), S.ResidentCount(), 9);
	const FRathayugaStreamPlan Hop = S.Teleport(P(4.1, 3.5));
	TestTrue(TEXT("a short hop skips the hysteresis: ") + Join(Hop.Unload), SameSet(Hop.Unload, {TEXT("t_02_02"), TEXT("t_02_03"), TEXT("t_02_04")}));
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaStreamCapTest, "Rathayuga.TileStreamer.MaxResident",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaStreamCapTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaStreamTestLocal;
	// Never passed on a long wandering walk, and the full ring is always there.
	for (const FRathayugaStreamTier& Tier : {FRathayugaStreamTier::Phone(), FRathayugaStreamTier::Pc()})
	{
		FRathayugaTileStreamerLogic S(Tier);
		FRandomStream Rng(77);
		double X = 8.5;
		double Y = 8.5;
		S.Update(P(X, Y));
		bool bOk = true;
		for (int32 I = 0; I < 3000 && bOk; ++I)
		{
			X += static_cast<double>(Rng.FRandRange(-0.12f, 0.12f));
			Y += static_cast<double>(Rng.FRandRange(-0.12f, 0.12f));
			S.Update(P(X, Y));
			if (S.ResidentCount() > Tier.MaxResident)
			{
				AddError(FString::Printf(TEXT("%s: %d tiles at step %d"), *Tier.Name, S.ResidentCount(), I));
				bOk = false;
			}
			for (const FString& Id : S.RingIds(P(X, Y)))
			{
				if (!S.IsResident(Id))
				{
					AddError(FString::Printf(TEXT("%s: %s missing at step %d"), *Tier.Name, *Id, I));
					bOk = false;
				}
			}
		}
	}

	// The farthest waiting tiles go first: a 3 x 3 ring, big hysteresis, at most 10 tiles.
	FRathayugaStreamTier Small;
	Small.Name = TEXT("test");
	Small.RingRadius = 1;
	Small.UnloadExtraM = 900.0;
	Small.MaxResident = 10;
	Small.MaxPins = 0;
	FRathayugaTileStreamerLogic S(Small);
	S.Update(P(8.5, 9.5));
	const FRathayugaStreamPlan Plan = S.Update(P(9.5, 9.5));
	TestEqual(TEXT("3 loads"), Plan.Load.Num(), 3);
	TestEqual(TEXT("10 resident"), S.ResidentCount(), 10);
	TestEqual(TEXT("2 unloads"), Plan.Unload.Num(), 2);
	TestTrue(TEXT("the nearest of column 7 stays"), S.IsResident(TEXT("t_07_09")));
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaStreamLoadOrderTest, "Rathayuga.TileStreamer.LoadOrder",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaStreamLoadOrderTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaStreamTestLocal;
	FRathayugaTileStreamerLogic S(FRathayugaStreamTier::Pc());
	S.Update(P(8.5, 9.5));
	// Walk east into tile 9: the new column x = 11 is ahead.
	const FRathayugaStreamPlan Plan = S.Update(P(9.05, 9.5));
	TestEqual(TEXT("5 loads"), Plan.Load.Num(), 5);
	for (const FString& Id : Plan.Load)
	{
		TestTrue(TEXT("ahead: ") + Id, Id.StartsWith(TEXT("t_11_")));
	}
	TestTrue(TEXT("nearest ahead first"), Plan.Load.Num() > 0 && Plan.Load[0] == TEXT("t_11_09"));
	const FRathayugaStreamPlan T = S.Teleport(P(3.5, 3.5));
	TestTrue(TEXT("teleport: player tile first"), T.Load.Num() > 0 && T.Load[0] == TEXT("t_03_03"));
	TestEqual(TEXT("teleport: 25 loads"), T.Load.Num(), 25);
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaStreamPinsTest, "Rathayuga.TileStreamer.Pins",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaStreamPinsTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaStreamTestLocal;
	FRathayugaTileStreamerLogic S(FRathayugaStreamTier::Phone());
	TestTrue(TEXT("pin two"), S.Pin(TEXT("ch01_school_of_arms"), {TEXT("t_08_09"), TEXT("t_09_09")}));
	S.Update(P(3.5, 3.5)); // far away
	TestTrue(TEXT("t_08_09 resident"), S.IsResident(TEXT("t_08_09")));
	TestTrue(TEXT("t_09_09 resident"), S.IsResident(TEXT("t_09_09")));
	TestEqual(TEXT("ring + pins"), S.ResidentCount(), 11);
	TestTrue(TEXT("pinned"), S.IsPinned(TEXT("t_08_09")));
	S.Unpin(TEXT("ch01_school_of_arms"));
	const FRathayugaStreamPlan Plan = S.Update(P(3.5, 3.5));
	TestTrue(TEXT("unpinned tiles go: ") + Join(Plan.Unload), SameSet(Plan.Unload, {TEXT("t_08_09"), TEXT("t_09_09")}));
	TestEqual(TEXT("9 resident"), S.ResidentCount(), 9);

	// Limited per tier (phone: 4 different tiles).
	FRathayugaTileStreamerLogic L(FRathayugaStreamTier::Phone());
	TestTrue(TEXT("m1 three"), L.Pin(TEXT("m1"), {TEXT("t_01_01"), TEXT("t_02_02"), TEXT("t_03_03")}));
	TestFalse(TEXT("m2 would make 5"), L.Pin(TEXT("m2"), {TEXT("t_04_04"), TEXT("t_05_05")}));
	TestTrue(TEXT("m2 makes 4"), L.Pin(TEXT("m2"), {TEXT("t_04_04"), TEXT("t_01_01")}));
	TestEqual(TEXT("4 pinned"), L.GetPinnedTiles().Num(), 4);
	TestTrue(TEXT("re-pin replaces"), L.Pin(TEXT("m1"), {TEXT("t_06_06")}));
	const TArray<FString> Pinned = L.GetPinnedTiles();
	TestTrue(TEXT("pinned sorted: ") + Join(Pinned), Pinned == TArray<FString>({TEXT("t_01_01"), TEXT("t_04_04"), TEXT("t_06_06")}));
	TestFalse(TEXT("not a tile"), L.Pin(TEXT("m3"), {TEXT("not_a_tile")}));
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaStreamRingTest, "Rathayuga.TileStreamer.RingAndDistance",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaStreamRingTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaStreamTestLocal;
	FRathayugaTileStreamerLogic S(FRathayugaStreamTier::Pc());
	const TArray<FString> Ring = S.RingIds(P(5.5, 5.5));
	TestEqual(TEXT("25 ring tiles"), Ring.Num(), 25);
	TestTrue(TEXT("first t_03_03"), Ring.Num() == 25 && Ring[0] == TEXT("t_03_03"));
	TestTrue(TEXT("last t_07_07"), Ring.Num() == 25 && Ring[24] == TEXT("t_07_07"));
	TestTrue(TEXT("centre distance 0"), FMath::IsNearlyEqual(FRathayugaTileStreamerLogic::CentreDistanceKm(P(5.5, 5.5), 5, 5), 0.0, 1e-9));
	TestTrue(TEXT("centre distance 1.5"), FMath::IsNearlyEqual(FRathayugaTileStreamerLogic::CentreDistanceKm(P(5.0, 5.5), 6, 5), 1.5, 1e-9));
	return true;
}

#endif // WITH_DEV_AUTOMATION_TESTS
