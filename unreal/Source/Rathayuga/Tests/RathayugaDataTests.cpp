// Game data (RathayugaDataSubsystem.h): the real game/ files load and answer the questions the game asks, and the
// location formats resolve as in engine-tests/World/LocationDbTests.cs.
#include "Misc/AutomationTest.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "RathayugaDataSubsystem.h"

#if WITH_DEV_AUTOMATION_TESTS

namespace RathayugaDataTestLocal
{
	/** Loads the real game data once per test (Content/GameData or ../game). */
	bool LoadReal(FAutomationTestBase& Test, FRathayugaGameData& OutData)
	{
		const FString Dir = FRathayugaGameData::FindDataDirectory();
		if (Dir.IsEmpty())
		{
			Test.AddError(TEXT("game data not found: run unreal/Scripts/sync_game_data.py or pass -RathayugaData=<repo>/game"));
			return false;
		}
		TArray<FString> Errors;
		const bool bOk = OutData.LoadFromDirectory(Dir, Errors);
		for (const FString& E : Errors)
		{
			Test.AddError(E);
		}
		return bOk;
	}

	/** Only the map (regions.json) of the real data, for the small location JSON below. */
	bool LoadRegions(FAutomationTestBase& Test, FRathayugaGameData& OutData)
	{
		const FString Dir = FRathayugaGameData::FindDataDirectory();
		FString Text;
		if (Dir.IsEmpty() || !FFileHelper::LoadFileToString(Text, *FPaths::Combine(Dir, TEXT("world/regions.json"))))
		{
			Test.AddError(TEXT("world/regions.json not found"));
			return false;
		}
		TArray<FString> Errors;
		const bool bOk = OutData.ParseRegions(Text, Errors);
		for (const FString& E : Errors)
		{
			Test.AddError(E);
		}
		return bOk;
	}
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaDataRealFilesTest, "Rathayuga.Data.RealFiles",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaDataRealFilesTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaDataTestLocal;
	FRathayugaGameData D;
	if (!LoadReal(*this, D))
	{
		return false;
	}
	TestTrue(TEXT("more than 100 characters"), D.Characters.Num() > 100);
	const FRathayugaCharacterInfo* Hero = D.FindCharacter(TEXT("p_sainik"));
	TestTrue(TEXT("p_sainik exists and is playable"), Hero != nullptr && Hero->bPlayable);
	TestTrue(TEXT("p_sainik has a height"), Hero != nullptr && Hero->HeightCm > 140 && Hero->HeightCm < 220);

	TestEqual(TEXT("origin x"), D.OriginXKm, 8);
	TestEqual(TEXT("origin y"), D.OriginYKm, 8);
	TestTrue(TEXT("tile t_08_09 (Hastinapura) on the map"), D.HasTile(8, 9) && D.FindTile(TEXT("t_08_09")) != nullptr);
	TestTrue(TEXT("tile t_09_09 on the map"), D.HasTile(9, 9));

	const FRathayugaPlaceInfo* School = D.FindPlace(TEXT("school_of_arms"));
	TestTrue(TEXT("school_of_arms at (8.7, 9.3)"), School != nullptr && FMath::IsNearlyEqual(School->XKm, 8.7, 1e-9) && FMath::IsNearlyEqual(School->YKm, 9.3, 1e-9));
	TestEqual(TEXT("no unresolved locations: ") + FString::Join(D.Problems, TEXT("; ")), D.Problems.Num(), 0);
	if (School != nullptr)
	{
		const FRathayugaWorldPos SchoolPos(School->XKm, School->YKm);
		for (const TCHAR* Id : {TEXT("loc_school_armoury"), TEXT("loc_school_range"), TEXT("loc_school_tree_target"), TEXT("loc_hastinapura_school")})
		{
			FRathayugaWorldPos Pos;
			const bool bFound = D.TryResolve(Id, Pos);
			TestTrue(FString::Printf(TEXT("%s resolves"), Id), bFound);
			if (bFound)
			{
				TestTrue(FString::Printf(TEXT("%s within 500 m of the school (%.0f m)"), Id, Pos.FlatDistanceM(SchoolPos)), Pos.FlatDistanceM(SchoolPos) < 500.0);
			}
		}
	}

	const FRathayugaMissionInfo* First = D.FindMission(TEXT("ch01_school_of_arms"));
	TestTrue(TEXT("first mission exists"), First != nullptr);
	if (First != nullptr)
	{
		TestEqual(TEXT("chapter 1"), First->Chapter, 1);
		TestEqual(TEXT("giver location"), First->GiverLocation, FString(TEXT("loc_school_armoury")));
		TestEqual(TEXT("start stage"), First->StartStage, FString(TEXT("intro")));
		TestTrue(TEXT("start stage is a stage"), First->Stages.Contains(First->StartStage));
	}
	TestTrue(TEXT("more than 100 missions"), D.Missions.Num() > 100);
	// Every mission giver location resolves.
	for (const FRathayugaMissionInfo& M : D.Missions)
	{
		FRathayugaWorldPos Pos;
		if (!M.GiverLocation.IsEmpty() && !D.TryResolve(M.GiverLocation, Pos))
		{
			AddError(FString::Printf(TEXT("%s: giver location %s does not resolve"), *M.Id, *M.GiverLocation));
		}
	}
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaDataLocationFormatsTest, "Rathayuga.Data.LocationFormats",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaDataLocationFormatsTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaDataTestLocal;
	FRathayugaGameData D;
	if (!LoadRegions(*this, D))
	{
		return false;
	}
	TArray<FString> Errors;
	const FString ListJson = TEXT(R"json({ "locations": [
		{ "id": "loc_school_range", "at": "school_of_arms", "offset_m": [ 20, -10 ], "radius_m": 25 },
		{ "id": "loc_range_target", "anchor": "loc_school_range", "offset_m": [ 0, 15, 2 ] },
		{ "id": "loc_free", "pos_km": [ 8.5, 9.5 ], "z_m": 4.5 },
		{ "id": "loc_city_gate", "settlement": "hastinapura", "offset_m": { "east": -600, "north": 0 } }
	] })json");
	TestTrue(TEXT("list format parses"), D.ParseLocations(ListJson, Errors));
	TestEqual(TEXT("no problems: ") + FString::Join(D.Problems, TEXT("; ")), D.Problems.Num(), 0);
	TestEqual(TEXT("4 locations"), D.Locations.Num(), 4);

	const FRathayugaLocationInfo* Range = D.FindLocation(TEXT("loc_school_range"));
	TestTrue(TEXT("range"), Range != nullptr && Range->AnchorId == TEXT("school_of_arms")
		&& FMath::IsNearlyEqual(Range->XKm, 8.72, 1e-9) && FMath::IsNearlyEqual(Range->YKm, 9.29, 1e-9) && FMath::IsNearlyEqual(Range->RadiusM, 25.0, 1e-9));
	FRathayugaWorldPos Pos;
	TestTrue(TEXT("target on top of the range"), D.TryResolve(TEXT("loc_range_target"), Pos)
		&& FMath::IsNearlyEqual(Pos.XKm, 8.72, 1e-9) && FMath::IsNearlyEqual(Pos.YKm, 9.305, 1e-9) && FMath::IsNearlyEqual(Pos.ZM, 2.f, 1e-4f));
	TestTrue(TEXT("free position"), D.TryResolve(TEXT("loc_free"), Pos)
		&& FMath::IsNearlyEqual(Pos.XKm, 8.5, 1e-9) && FMath::IsNearlyEqual(Pos.YKm, 9.5, 1e-9) && FMath::IsNearlyEqual(Pos.ZM, 4.5f, 1e-4f));
	TestTrue(TEXT("city gate 600 m west of Hastinapura"), D.TryResolve(TEXT("loc_city_gate"), Pos) && FMath::IsNearlyEqual(Pos.XKm, 8.4, 1e-9));

	FRathayugaGameData O;
	LoadRegions(*this, O);
	TestTrue(TEXT("object format parses"), O.ParseLocations(TEXT(R"json({ "locations": { "loc_a": { "poi": "raja_nivesana" } } })json"), Errors));
	TestTrue(TEXT("object format: loc_a at the palace (9.0, 9.6)"), O.TryResolve(TEXT("loc_a"), Pos)
		&& FMath::IsNearlyEqual(Pos.XKm, 9.0, 1e-9) && FMath::IsNearlyEqual(Pos.YKm, 9.6, 1e-9));

	FRathayugaGameData B;
	LoadRegions(*this, B);
	B.ParseLocations(TEXT(R"json({ "locations": [
		{ "id": "loc_unknown", "at": "no_such_place" },
		{ "id": "loc_noanchor", "offset_m": [ 1, 1 ] },
		{ "id": "loc_loop_a", "at": "loc_loop_b" },
		{ "id": "loc_loop_b", "at": "loc_loop_a" },
		{ "id": "loc_ok", "at": "school_of_arms" }
	] })json"), Errors);
	TestEqual(TEXT("only loc_ok resolves"), B.Locations.Num(), 1);
	TestTrue(TEXT("loc_ok"), B.FindLocation(TEXT("loc_ok")) != nullptr);
	bool bUnknownListed = false;
	bool bNoAnchorListed = false;
	bool bLoopListed = false;
	for (const FString& Problem : B.Problems)
	{
		bUnknownListed |= Problem.StartsWith(TEXT("loc_unknown"));
		bNoAnchorListed |= Problem.StartsWith(TEXT("loc_noanchor"));
		bLoopListed |= Problem.Contains(TEXT("loop"));
	}
	const FString AllProblems = FString::Join(B.Problems, TEXT("; "));
	TestTrue(TEXT("loc_unknown listed in problems: ") + AllProblems, bUnknownListed);
	TestTrue(TEXT("loc_noanchor listed in problems: ") + AllProblems, bNoAnchorListed);
	TestTrue(TEXT("the loop listed in problems: ") + AllProblems, bLoopListed);
	return true;
}

#endif // WITH_DEV_AUTOMATION_TESTS
