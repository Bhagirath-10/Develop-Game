// The hero's look and clips (made by unreal/Scripts/import_assets.py from pipeline/out/chars/<id>/<id>.glb and its
// <id>_anims.json): /Game/Rathayuga/Imported/Characters/DA_Hero. ARathayugaCharacter loads it at start.
#pragma once

#include "CoreMinimal.h"
#include "Engine/DataAsset.h"
#include "RathayugaHeroData.generated.h"

class USkeletalMesh;
class UAnimSequence;

/** One clip of pipeline/anim.py (idle, walk, run, sprint, bow_draw, bow_hold, bow_release ...). */
USTRUCT(BlueprintType)
struct RATHAYUGA_API FRathayugaClip
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Hero")
	FName Name;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Hero")
	TObjectPtr<UAnimSequence> Anim;

	/** Metres per second the character must move at for the feet not to slide (0 = stands still). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Hero")
	float SpeedMps = 0.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Hero")
	bool bLoop = true;
};

UCLASS(BlueprintType)
class RATHAYUGA_API URathayugaHeroData : public UDataAsset
{
	GENERATED_BODY()

public:
	/** Roster id of the hero (p_sainik). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Hero")
	FString CharacterId;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Hero")
	TObjectPtr<USkeletalMesh> Mesh;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Hero")
	TArray<FRathayugaClip> Clips;

	/** Yaw of the mesh inside the capsule. The .glb faces glTF +Z = Unreal +Y, the capsule faces +X: -90. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Hero")
	float MeshYawDeg = -90.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Hero")
	float MeshScale = 1.f;

	/** Standing height in metres (roster height_cm / 100). Sizes the capsule. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Hero")
	float HeightM = 1.76f;

	/** The clip of this name, or null. */
	const FRathayugaClip* FindClip(FName ClipName) const;

	static FSoftObjectPath DefaultAssetPath();
};
