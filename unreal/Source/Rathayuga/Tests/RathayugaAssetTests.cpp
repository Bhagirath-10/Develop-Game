// Imported assets (made by unreal/Scripts/import_assets.py): the tile and hero data assets exist and are complete.
// Without imported assets (a fresh clone) these tests only warn. CI passes -RathayugaRequireAssets=tiles+hero (what
// its import made; -RathayugaRequireAssets alone means both), and then a missing asset of those kinds is an error.
#include "Misc/AutomationTest.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "Animation/AnimSequence.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "RathayugaCoords.h"
#include "RathayugaHeroData.h"
#include "RathayugaTileData.h"

#if WITH_DEV_AUTOMATION_TESTS

namespace RathayugaAssetTestLocal
{
	bool RequireAssets(const TCHAR* Kind)
	{
		FString Kinds;
		if (FParse::Value(FCommandLine::Get(), TEXT("RathayugaRequireAssets="), Kinds))
		{
			TArray<FString> List;
			Kinds.ParseIntoArray(List, TEXT("+"), true);
			return List.Contains(Kind);
		}
		return FParse::Param(FCommandLine::Get(), TEXT("RathayugaRequireAssets"));
	}

	/** Error when this kind of asset is required (-RathayugaRequireAssets), else a warning. Returns false either way. */
	bool Missing(FAutomationTestBase& Test, const TCHAR* Kind, const FString& What)
	{
		if (RequireAssets(Kind))
		{
			Test.AddError(What);
		}
		else
		{
			Test.AddWarning(What + TEXT(" (not imported yet: run unreal/Scripts/import_assets.py)"));
		}
		return false;
	}
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaAssetTilesTest, "Rathayuga.Assets.TileData",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaAssetTilesTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaAssetTestLocal;
	for (const TCHAR* Id : {TEXT("t_08_09"), TEXT("t_09_09")})
	{
		const FSoftObjectPath Path = URathayugaTileData::AssetPathFor(Id);
		const URathayugaTileData* Tile = Cast<URathayugaTileData>(Path.TryLoad());
		if (Tile == nullptr)
		{
			Missing(*this, TEXT("tiles"), FString::Printf(TEXT("tile data %s missing"), *Path.ToString()));
			continue;
		}
		int32 X = 0;
		int32 Y = 0;
		RathayugaCoords::ParseTileId(Id, X, Y);
		TestEqual(FString::Printf(TEXT("%s id"), Id), Tile->TileId, FString(Id));
		TestTrue(FString::Printf(TEXT("%s tile x, y"), Id), Tile->TileX == X && Tile->TileY == Y);
		TestTrue(FString::Printf(TEXT("%s has ground"), Id), Tile->TerrainMeshes.Num() > 0 && Tile->TerrainMeshes[0] != nullptr);
		TestTrue(FString::Printf(TEXT("%s has colliders or ground collision"), Id), Tile->CollisionMeshes.Num() > 0 || Tile->TerrainMeshes.Num() > 0);
		TestTrue(FString::Printf(TEXT("%s import correction is sane (scale %.3f)"), Id, Tile->ImportFixScale), Tile->ImportFixScale > 0.f);
		for (const UStaticMesh* Ground : Tile->TerrainMeshes)
		{
			if (Ground == nullptr)
			{
				continue;
			}
			// After the correction, the ground of a 1 km tile spans about 1 km east and 1 km south of the corner.
			const FBox Box = Ground->GetBoundingBox().TransformBy(Tile->GetImportFix());
			TestTrue(FString::Printf(TEXT("%s ground size %s"), Id, *Box.GetSize().ToString()),
				Box.GetSize().X > 50000.0 && Box.GetSize().X < 150000.0 && Box.GetSize().Y > 50000.0 && Box.GetSize().Y < 150000.0);
			TestTrue(FString::Printf(TEXT("%s ground lies east and south of the corner %s"), Id, *Box.GetCenter().ToString()),
				Box.GetCenter().X > 0.0 && Box.GetCenter().Y < 0.0);
		}
		AddInfo(FString::Printf(TEXT("%s: %d ground, %d town, %d collider meshes, %d instances"), Id, Tile->TerrainMeshes.Num(),
			Tile->StaticMeshes.Num(), Tile->CollisionMeshes.Num(), Tile->CountInstances()));
	}
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaAssetHeroTest, "Rathayuga.Assets.HeroData",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaAssetHeroTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaAssetTestLocal;
	const FSoftObjectPath Path = URathayugaHeroData::DefaultAssetPath();
	const URathayugaHeroData* Hero = Cast<URathayugaHeroData>(Path.TryLoad());
	if (Hero == nullptr)
	{
		Missing(*this, TEXT("hero"), FString::Printf(TEXT("hero data %s missing"), *Path.ToString()));
		return true;
	}
	TestTrue(TEXT("hero has a mesh"), Hero->Mesh != nullptr);
	for (const TCHAR* Clip : {TEXT("idle"), TEXT("walk"), TEXT("run")})
	{
		TestTrue(FString::Printf(TEXT("hero has clip %s"), Clip), Hero->FindClip(FName(Clip)) != nullptr);
	}
	TestTrue(TEXT("hero height 1.4 .. 2.2 m"), Hero->HeightM > 1.4f && Hero->HeightM < 2.2f);
	if (Hero->Mesh != nullptr)
	{
		const FBoxSphereBounds Bounds = Hero->Mesh->GetBounds();
		const double TallCm = Bounds.BoxExtent.Z * 2.0 * Hero->MeshScale;
		TestTrue(FString::Printf(TEXT("hero mesh is about as tall as the roster says (%.0f cm)"), TallCm), TallCm > Hero->HeightM * 100.0 * 0.8 && TallCm < Hero->HeightM * 100.0 * 1.25);
	}
	return true;
}

#endif // WITH_DEV_AUTOMATION_TESTS
