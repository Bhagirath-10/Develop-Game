// Coordinates: world km <-> Unreal cm, tile corners, glTF axes, placement yaw (RathayugaCoords.h).
// Mirrors engine-tests/Core/WorldPosTests.cs and FloatingOriginTests.cs, plus the glTF conversion of
// preview/src/world.js (x east, y up, z = -north).
#include "Misc/AutomationTest.h"
#include "RathayugaCoords.h"

#if WITH_DEV_AUTOMATION_TESTS

namespace RathayugaCoordsTestLocal
{
	bool Near(double A, double B, double Tol = 1e-6)
	{
		return FMath::IsNearlyEqual(A, B, Tol);
	}

	bool NearVec(const FVector& A, const FVector& B, double Tol = 1e-3)
	{
		return A.Equals(B, Tol);
	}
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaCoordsWorldToUETest, "Rathayuga.Coords.WorldToUE",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaCoordsWorldToUETest::RunTest(const FString& Parameters)
{
	using namespace RathayugaCoordsTestLocal;
	TestTrue(TEXT("origin (8, 8) km is Unreal 0"), NearVec(RathayugaCoords::WorldToUE(FRathayugaWorldPos(8.0, 8.0, 0.f)), FVector::ZeroVector));
	// 1 km east, 1.4 km north, 4.5 m up: X east, Y = -north, Z up, centimetres.
	TestTrue(TEXT("(9.0, 9.4, 4.5) -> (100000, -140000, 450)"),
		NearVec(RathayugaCoords::WorldToUE(FRathayugaWorldPos(9.0, 9.4, 4.5f)), FVector(100000.0, -140000.0, 450.0)));
	TestTrue(TEXT("start at the school of arms"),
		NearVec(RathayugaCoords::WorldToUE(FRathayugaWorldPos(RathayugaCoords::StartXKm, RathayugaCoords::StartYKm, 0.f)), FVector(68000.0, -128000.0, 0.0)));
	TestTrue(TEXT("another origin"), NearVec(RathayugaCoords::WorldToUE(FRathayugaWorldPos(9.0, 9.0, 0.f), 9, 9), FVector::ZeroVector));

	// Round trip, also far out (the 22 km map edge).
	const FRathayugaWorldPos Samples[] = {FRathayugaWorldPos(8.68, 9.28, 12.f), FRathayugaWorldPos(0.0, 0.0, 0.f), FRathayugaWorldPos(21.999, 15.5, 300.f)};
	for (const FRathayugaWorldPos& P : Samples)
	{
		const FRathayugaWorldPos Back = RathayugaCoords::UEToWorld(RathayugaCoords::WorldToUE(P));
		TestTrue(FString::Printf(TEXT("round trip %.3f %.3f"), P.XKm, P.YKm),
			Near(Back.XKm, P.XKm, 1e-9) && Near(Back.YKm, P.YKm, 1e-9) && Near(Back.ZM, P.ZM, 1e-4));
	}

	// Handedness: walking north in the world is walking towards -Y in Unreal; east is +X.
	const FVector North = RathayugaCoords::WorldToUE(FRathayugaWorldPos(8.0, 8.001, 0.f));
	const FVector East = RathayugaCoords::WorldToUE(FRathayugaWorldPos(8.001, 8.0, 0.f));
	TestTrue(TEXT("north is -Y"), Near(North.Y, -100.0) && Near(North.X, 0.0));
	TestTrue(TEXT("east is +X"), Near(East.X, 100.0) && Near(East.Y, 0.0));
	// Seen from above (Z up) with X east and Y south, turning from east to north is counter-clockwise in the world:
	// the cross product east x north must point DOWN in Unreal's left-handed frame (it is the same physical turn).
	TestTrue(TEXT("east x north points along -Z (left-handed)"), FVector::CrossProduct(East, North).Z < 0.0);
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaCoordsTilesTest, "Rathayuga.Coords.Tiles",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaCoordsTilesTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaCoordsTestLocal;
	// WorldPosTests: tile of a position, ids.
	const FRathayugaWorldPos P(8.7, 9.3);
	TestEqual(TEXT("tile x"), P.TileX(), 8);
	TestEqual(TEXT("tile y"), P.TileY(), 9);
	TestEqual(TEXT("tile id"), P.TileId(), FString(TEXT("t_08_09")));
	TestEqual(TEXT("near the edge"), FRathayugaWorldPos(19.999, 13.0).TileId(), FString(TEXT("t_19_13")));
	TestTrue(TEXT("flat distance 300 m east 400 m north = 500 m"), Near(FRathayugaWorldPos(1.0, 1.0).FlatDistanceM(FRathayugaWorldPos(1.3, 1.4)), 500.0, 1e-6));
	const FRathayugaWorldPos Moved = FRathayugaWorldPos(9.0, 9.0, 1.f).OffsetM(250.0, 0.0, 5.f);
	TestTrue(TEXT("offset"), Near(Moved.XKm, 9.25, 1e-9) && Near(Moved.YKm, 9.0, 1e-9) && Near(Moved.ZM, 6.0, 1e-5));

	int32 X = -1;
	int32 Y = -1;
	TestTrue(TEXT("parse t_08_09"), RathayugaCoords::ParseTileId(TEXT("t_08_09"), X, Y) && X == 8 && Y == 9);
	TestEqual(TEXT("make"), RathayugaCoords::MakeTileId(8, 9), FString(TEXT("t_08_09")));
	TestFalse(TEXT("t_08"), RathayugaCoords::ParseTileId(TEXT("t_08"), X, Y));
	TestFalse(TEXT("x_08_09"), RathayugaCoords::ParseTileId(TEXT("x_08_09"), X, Y));
	TestFalse(TEXT("t_-1_09"), RathayugaCoords::ParseTileId(TEXT("t_-1_09"), X, Y));
	TestFalse(TEXT("empty"), RathayugaCoords::ParseTileId(FString(), X, Y));

	// The south-west corner of t_08_09 is 0 km east, 1 km north of the origin.
	TestTrue(TEXT("tile origin t_08_09"), NearVec(RathayugaCoords::TileOriginUE(8, 9), FVector(0.0, -100000.0, 0.0)));
	TestTrue(TEXT("tile origin t_09_09"), NearVec(RathayugaCoords::TileOriginUE(9, 9), FVector(100000.0, -100000.0, 0.0)));
	// A tile-local point lands where the world position says.
	const FVector Local = RathayugaCoords::TileOriginUE(8, 9) + RathayugaCoords::TileLocalToUE(680.0, 280.0, 3.0);
	TestTrue(TEXT("tile-local (680, 280, 3) of t_08_09 = world (8.68, 9.28, 3)"),
		NearVec(Local, RathayugaCoords::WorldToUE(FRathayugaWorldPos(8.68, 9.28, 3.f))));
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaCoordsGltfTest, "Rathayuga.Coords.Gltf",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaCoordsGltfTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaCoordsTestLocal;
	// glTF (x east, y up, z = -north), metres -> Unreal (X east, Y south, Z up), cm. The same point as tile-local.
	const FVector G(680.0, 3.0, -280.0);
	TestTrue(TEXT("glTF point = tile-local point"), NearVec(RathayugaCoords::GltfToUE(G), RathayugaCoords::TileLocalToUE(680.0, 280.0, 3.0)));
	TestTrue(TEXT("glTF scale swaps y and z"), NearVec(RathayugaCoords::GltfScaleToUE(FVector(1.0, 2.0, 3.0)), FVector(1.0, 3.0, 2.0)));

	// A glTF rotation of +90 deg about +Y (up) turns glTF +Z (= -north = south) to +X (east): a counter-clockwise
	// turn seen from above. In Unreal, south (+Y) -> east (+X) is yaw -90. Checked by rotating vectors, so the test
	// does not depend on sign conventions.
	const double S = FMath::Sin(UE_DOUBLE_PI / 4.0);
	const FQuat Q = RathayugaCoords::GltfQuatToUE(0.0, S, 0.0, S);
	const FVector SouthUE(0.0, 1.0, 0.0);
	TestTrue(TEXT("glTF +90 about up turns south to east"), NearVec(Q.RotateVector(SouthUE), FVector(1.0, 0.0, 0.0), 1e-6));
	TestTrue(TEXT("as a yaw that is -90"), Near(Q.Rotator().Yaw, -90.0, 1e-4));

	// The general rule: converting then rotating = rotating in glTF then converting.
	const FVector V(0.3, -1.2, 2.5);
	const FQuat GltfQ = FQuat(FVector(0.2, 0.9, -0.4).GetSafeNormal(), 0.7);
	// Rotate V in glTF space with the glTF quaternion (the maths is axis-independent).
	const FVector RotatedInGltf = GltfQ.RotateVector(V);
	const FQuat InUE = RathayugaCoords::GltfQuatToUE(GltfQ.X, GltfQ.Y, GltfQ.Z, GltfQ.W);
	TestTrue(TEXT("convert(rotate(v)) == rotate'(convert(v))"),
		NearVec(RathayugaCoords::GltfToUE(RotatedInGltf), InUE.RotateVector(RathayugaCoords::GltfToUE(V)), 1e-3));

	// An instance transform of EXT_mesh_gpu_instancing.
	const FTransform T = RathayugaCoords::GltfInstanceToUE(FVector(10.0, 2.0, -20.0), FVector4(0.0, 0.0, 0.0, 1.0), FVector(1.0, 2.0, 1.0));
	TestTrue(TEXT("instance translation"), NearVec(T.GetLocation(), FVector(1000.0, -2000.0, 200.0)));
	TestTrue(TEXT("instance scale"), NearVec(T.GetScale3D(), FVector(1.0, 1.0, 2.0)));
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaCoordsPlacementTest, "Rathayuga.Coords.Placement",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaCoordsPlacementTest::RunTest(const FString& Parameters)
{
	using namespace RathayugaCoordsTestLocal;
	// pipeline/tile_build.py ROTATION_RULE: rot 0 = front faces south; rot pi/2 = front faces east.
	TestTrue(TEXT("rot 0 faces south (+Y)"), NearVec(RathayugaCoords::ForwardFromRot(0.0), FVector(0.0, 1.0, 0.0), 1e-9));
	TestTrue(TEXT("rot pi/2 faces east (+X)"), NearVec(RathayugaCoords::ForwardFromRot(UE_DOUBLE_HALF_PI), FVector(1.0, 0.0, 0.0), 1e-9));
	TestTrue(TEXT("yaw of rot 0"), Near(RathayugaCoords::YawDegFromRot(0.0), 0.0));
	TestTrue(TEXT("yaw of rot pi/2"), Near(RathayugaCoords::YawDegFromRot(UE_DOUBLE_HALF_PI), -90.0, 1e-9));

	// A mesh whose front is +Y (glTF +Z) placed with rot pi/2 must face east.
	const FTransform T = RathayugaCoords::PlacementTransform(10.0, 20.0, 1.5, UE_DOUBLE_HALF_PI, 2.0);
	TestTrue(TEXT("placement turns the mesh front (+Y) to east (+X)"), NearVec(T.TransformVectorNoScale(FVector(0.0, 1.0, 0.0)), FVector(1.0, 0.0, 0.0), 1e-6));
	TestTrue(TEXT("placement position"), NearVec(T.GetLocation(), FVector(1000.0, -2000.0, 150.0)));
	TestTrue(TEXT("placement scale"), NearVec(T.GetScale3D(), FVector(2.0)));
	// Every rot: the transform agrees with ForwardFromRot.
	for (int32 I = 0; I < 16; ++I)
	{
		const double Rot = I * UE_DOUBLE_PI / 8.0 - UE_DOUBLE_PI;
		const FTransform R = RathayugaCoords::PlacementTransform(0.0, 0.0, 0.0, Rot);
		TestTrue(FString::Printf(TEXT("forward of rot %.3f"), Rot), NearVec(R.TransformVectorNoScale(FVector(0.0, 1.0, 0.0)), RathayugaCoords::ForwardFromRot(Rot), 1e-6));
	}
	return true;
}

#endif // WITH_DEV_AUTOMATION_TESTS
