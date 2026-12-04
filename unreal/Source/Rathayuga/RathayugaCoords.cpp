// Coordinates of RATHAYUGA in Unreal: see RathayugaCoords.h.
#include "RathayugaCoords.h"

int32 FRathayugaWorldPos::TileX() const
{
	return FMath::FloorToInt32(XKm);
}

int32 FRathayugaWorldPos::TileY() const
{
	return FMath::FloorToInt32(YKm);
}

FString FRathayugaWorldPos::TileId() const
{
	return RathayugaCoords::MakeTileId(TileX(), TileY());
}

double FRathayugaWorldPos::FlatDistanceM(const FRathayugaWorldPos& Other) const
{
	const double DX = (Other.XKm - XKm) * 1000.0;
	const double DY = (Other.YKm - YKm) * 1000.0;
	return FMath::Sqrt(DX * DX + DY * DY);
}

FRathayugaWorldPos FRathayugaWorldPos::OffsetM(double EastM, double NorthM, float UpM) const
{
	return FRathayugaWorldPos(XKm + EastM / 1000.0, YKm + NorthM / 1000.0, ZM + UpM);
}

namespace RathayugaCoords
{
	FVector WorldToUE(const FRathayugaWorldPos& P, int32 OriginXKm, int32 OriginYKm)
	{
		return FVector(
			(P.XKm - static_cast<double>(OriginXKm)) * CmPerKm,
			-(P.YKm - static_cast<double>(OriginYKm)) * CmPerKm,
			static_cast<double>(P.ZM) * CmPerM);
	}

	FRathayugaWorldPos UEToWorld(const FVector& V, int32 OriginXKm, int32 OriginYKm)
	{
		return FRathayugaWorldPos(
			static_cast<double>(OriginXKm) + V.X / CmPerKm,
			static_cast<double>(OriginYKm) - V.Y / CmPerKm,
			static_cast<float>(V.Z / CmPerM));
	}

	FVector TileOriginUE(int32 TileX, int32 TileY, int32 OriginXKm, int32 OriginYKm)
	{
		return WorldToUE(FRathayugaWorldPos(static_cast<double>(TileX), static_cast<double>(TileY), 0.f), OriginXKm, OriginYKm);
	}

	FVector TileLocalToUE(double EastM, double NorthM, double UpM)
	{
		return FVector(EastM * CmPerM, -NorthM * CmPerM, UpM * CmPerM);
	}

	FVector GltfToUE(const FVector& GltfMetres)
	{
		return FVector(GltfMetres.X * CmPerM, GltfMetres.Z * CmPerM, GltfMetres.Y * CmPerM);
	}

	FVector GltfScaleToUE(const FVector& GltfScale)
	{
		return FVector(GltfScale.X, GltfScale.Z, GltfScale.Y);
	}

	FQuat GltfQuatToUE(double X, double Y, double Z, double W)
	{
		// A rotation R in glTF axes becomes P R P in Unreal axes (P swaps y and z, a mirror). A mirrored rotation turns
		// about the mirrored axis by the opposite angle: (axis * sin(a/2), cos(a/2)) -> (-P axis * sin(a/2), cos(a/2)).
		FQuat Q(-X, -Z, -Y, W);
		Q.Normalize();
		return Q;
	}

	FTransform GltfInstanceToUE(const FVector& Translation, const FVector4& Rotation, const FVector& Scale)
	{
		return FTransform(GltfQuatToUE(Rotation.X, Rotation.Y, Rotation.Z, Rotation.W), GltfToUE(Translation), GltfScaleToUE(Scale));
	}

	double YawDegFromRot(double RotRad)
	{
		return FRotator::NormalizeAxis(-FMath::RadiansToDegrees(RotRad));
	}

	FVector ForwardFromRot(double RotRad)
	{
		// Blender front (east, north) = (sin rot, -cos rot); Unreal X = east, Y = -north.
		return FVector(FMath::Sin(RotRad), FMath::Cos(RotRad), 0.0);
	}

	FTransform PlacementTransform(double EastM, double NorthM, double UpM, double RotRad, double Scale)
	{
		return FTransform(FRotator(0.0, YawDegFromRot(RotRad), 0.0), TileLocalToUE(EastM, NorthM, UpM), FVector(Scale));
	}

	FString MakeTileId(int32 X, int32 Y)
	{
		return FString::Printf(TEXT("t_%02d_%02d"), X, Y);
	}

	bool ParseTileId(const FString& Id, int32& OutX, int32& OutY)
	{
		OutX = 0;
		OutY = 0;
		if (!Id.StartsWith(TEXT("t_"), ESearchCase::CaseSensitive))
		{
			return false;
		}
		TArray<FString> Parts;
		Id.ParseIntoArray(Parts, TEXT("_"), false);
		if (Parts.Num() != 3 || Parts[1].IsEmpty() || Parts[2].IsEmpty() || !Parts[1].IsNumeric() || !Parts[2].IsNumeric())
		{
			return false;
		}
		// IsNumeric accepts signs and dots; tile ids are plain digits.
		for (const FString& Part : {Parts[1], Parts[2]})
		{
			for (const TCHAR Ch : Part)
			{
				if (Ch < TEXT('0') || Ch > TEXT('9'))
				{
					return false;
				}
			}
		}
		OutX = FCString::Atoi(*Parts[1]);
		OutY = FCString::Atoi(*Parts[2]);
		return true;
	}
}
