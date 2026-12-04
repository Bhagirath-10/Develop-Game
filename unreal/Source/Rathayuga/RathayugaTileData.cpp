// What one imported world tile holds: see RathayugaTileData.h.
#include "RathayugaTileData.h"

FTransform URathayugaTileData::GetImportFix() const
{
	const double S = ImportFixScale > 0.f ? static_cast<double>(ImportFixScale) : 1.0;
	return FTransform(FRotator(0.0, static_cast<double>(ImportFixYawDeg), 0.0), FVector::ZeroVector, FVector(S, bImportFixMirrorY ? -S : S, S));
}

int32 URathayugaTileData::CountInstances() const
{
	int32 N = Animals.Num();
	for (const FRathayugaGltfInstances& G : SharedInstances)
	{
		N += G.Translations.Num();
	}
	for (const FRathayugaInstancedMesh& T : Trees)
	{
		N += T.Placements.Num();
	}
	for (const FRathayugaInstancedMesh& P : Props)
	{
		N += P.Placements.Num();
	}
	return N;
}

FSoftObjectPath URathayugaTileData::AssetPathFor(const FString& InTileId)
{
	return FSoftObjectPath(FString::Printf(TEXT("/Game/Rathayuga/Imported/World/%s/DA_%s.DA_%s"), *InTileId, *InTileId, *InTileId));
}
