// One world tile in the level: see RathayugaTileActor.h.
#include "RathayugaTileActor.h"
#include "Rathayuga.h"
#include "RathayugaCoords.h"
#include "RathayugaTileData.h"
#include "Animation/AnimSequence.h"
#include "Components/HierarchicalInstancedStaticMeshComponent.h"
#include "Components/SceneComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/CollisionProfile.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "UObject/UObjectGlobals.h"

ARathayugaTileActor::ARathayugaTileActor()
{
	PrimaryActorTick.bCanEverTick = false;
	SceneRoot = CreateDefaultSubobject<USceneComponent>(TEXT("TileRoot"));
	SceneRoot->SetMobility(EComponentMobility::Static);
	RootComponent = SceneRoot;
	bPhoneQuality = RathayugaPlatform::IsPhoneTier();
}

FString ARathayugaTileActor::GetTileId() const
{
	return TileData != nullptr ? TileData->TileId : FString();
}

void ARathayugaTileActor::OnConstruction(const FTransform& Transform)
{
	Super::OnConstruction(Transform);
	BuildTile();
}

void ARathayugaTileActor::BeginPlay()
{
	Super::BeginPlay();
	if (!bBuilt)
	{
		BuildTile();
	}
}

void ARathayugaTileActor::EndPlay(const EEndPlayReason::Type EndPlayReason)
{
	ClearTile();
	Super::EndPlay(EndPlayReason);
}

FName ARathayugaTileActor::UniqueComponentName(const TCHAR* Prefix) const
{
	return MakeUniqueObjectName(const_cast<ARathayugaTileActor*>(this), UActorComponent::StaticClass(), FName(Prefix));
}

void ARathayugaTileActor::ClearTile()
{
	for (UActorComponent* Comp : Built)
	{
		if (Comp != nullptr)
		{
			Comp->DestroyComponent();
		}
	}
	Built.Reset();
	BuiltInstances = 0;
	bBuilt = false;
}

void ARathayugaTileActor::AddMeshes(const TArray<TObjectPtr<UStaticMesh>>& Meshes, const TCHAR* Prefix, bool bDrawn, bool bSolid, const FTransform& Fix)
{
	for (UStaticMesh* Asset : Meshes)
	{
		if (Asset == nullptr)
		{
			continue;
		}
		UStaticMeshComponent* Comp = NewObject<UStaticMeshComponent>(this, UniqueComponentName(Prefix), RF_Transient);
		Comp->SetMobility(EComponentMobility::Static);
		Comp->SetupAttachment(SceneRoot);
		Comp->SetRelativeTransform(Fix);
		Comp->SetStaticMesh(Asset);
		Comp->SetCollisionProfileName(bSolid ? UCollisionProfile::BlockAll_ProfileName : UCollisionProfile::NoCollision_ProfileName);
		if (!bDrawn)
		{
			Comp->SetVisibility(false);
			Comp->SetHiddenInGame(true);
			Comp->SetCastShadow(false);
			Comp->bAffectDistanceFieldLighting = false;
		}
		Comp->RegisterComponent();
		Built.Add(Comp);
	}
}

UHierarchicalInstancedStaticMeshComponent* ARathayugaTileActor::NewInstancedComponent(UStaticMesh* InMesh, const TCHAR* Prefix)
{
	UHierarchicalInstancedStaticMeshComponent* Comp = NewObject<UHierarchicalInstancedStaticMeshComponent>(this, UniqueComponentName(Prefix), RF_Transient);
	Comp->SetMobility(EComponentMobility::Static);
	Comp->SetupAttachment(SceneRoot);
	Comp->SetStaticMesh(InMesh);
	return Comp;
}

void ARathayugaTileActor::AddInstanced(const FRathayugaInstancedMesh& Entry, const TCHAR* Prefix, const FTransform& Fix)
{
	if (Entry.Mesh == nullptr || Entry.Placements.Num() == 0)
	{
		return;
	}
	UHierarchicalInstancedStaticMeshComponent* Comp = NewInstancedComponent(Entry.Mesh, Prefix);
	Comp->SetCollisionProfileName(Entry.bCollision ? UCollisionProfile::BlockAll_ProfileName : UCollisionProfile::NoCollision_ProfileName);
	Comp->SetCastShadow(Entry.bCastShadow);
	if (Entry.CullDistanceM > 0.f)
	{
		const float CullM = bPhoneQuality ? Entry.CullDistanceM * PhoneCullScale : Entry.CullDistanceM;
		Comp->SetCullDistances(0, FMath::RoundToInt32(CullM * 100.f));
	}
	TArray<FTransform> Instances;
	Instances.Reserve(Entry.Placements.Num());
	for (int32 I = 0; I < Entry.Placements.Num(); ++I)
	{
		const FVector4& P = Entry.Placements[I];
		const double S = Entry.Scales.IsValidIndex(I) ? static_cast<double>(Entry.Scales[I]) : 1.0;
		// Unreal applies the left transform first: the import correction in mesh space, then the placement.
		Instances.Add(Fix * RathayugaCoords::PlacementTransform(P.X, P.Y, P.Z, P.W, S));
	}
	Comp->RegisterComponent();
	Comp->AddInstances(Instances, false);
	BuiltInstances += Instances.Num();
	Built.Add(Comp);
}

void ARathayugaTileActor::BuildTile()
{
	ClearTile();
	if (TileData == nullptr)
	{
		return;
	}
	const URathayugaTileData* TD = TileData;
	const FTransform Fix = TD->GetImportFix();

	AddMeshes(TD->TerrainMeshes, TEXT("Terrain"), true, true, Fix);
	AddMeshes(TD->StaticMeshes, TEXT("Town"), true, false, Fix);
	AddMeshes(TD->CollisionMeshes, TEXT("Collider"), false, true, Fix);

	for (const FRathayugaGltfInstances& Shared : TD->SharedInstances)
	{
		if (Shared.Mesh == nullptr || Shared.Translations.Num() == 0)
		{
			continue;
		}
		UHierarchicalInstancedStaticMeshComponent* Comp = NewInstancedComponent(Shared.Mesh, TEXT("Shared"));
		Comp->SetCollisionProfileName(UCollisionProfile::NoCollision_ProfileName);
		TArray<FTransform> Instances;
		Instances.Reserve(Shared.Translations.Num());
		for (int32 I = 0; I < Shared.Translations.Num(); ++I)
		{
			const FVector4 Rot = Shared.Rotations.IsValidIndex(I) ? Shared.Rotations[I] : FVector4(0.0, 0.0, 0.0, 1.0);
			const FVector Scl = Shared.Scales.IsValidIndex(I) ? Shared.Scales[I] : FVector::OneVector;
			Instances.Add(Fix * RathayugaCoords::GltfInstanceToUE(Shared.Translations[I], Rot, Scl));
		}
		Comp->RegisterComponent();
		Comp->AddInstances(Instances, false);
		BuiltInstances += Instances.Num();
		Built.Add(Comp);
	}

	for (const FRathayugaInstancedMesh& Tree : TD->Trees)
	{
		AddInstanced(Tree, TEXT("Trees"), Fix);
	}
	for (const FRathayugaInstancedMesh& Prop : TD->Props)
	{
		AddInstanced(Prop, TEXT("Props"), Fix);
	}

	const int32 MaxAnimals = bPhoneQuality ? MaxAnimalsPhone : MaxAnimalsPc;
	int32 Animals = 0;
	for (const FRathayugaAnimalSpawn& Spawn : TD->Animals)
	{
		if (Animals >= MaxAnimals)
		{
			break;
		}
		if (Spawn.Mesh == nullptr)
		{
			continue;
		}
		USkeletalMeshComponent* Comp = NewObject<USkeletalMeshComponent>(this, UniqueComponentName(TEXT("Animal")), RF_Transient);
		Comp->SetMobility(EComponentMobility::Movable);
		Comp->SetupAttachment(SceneRoot);
		const FVector4& P = Spawn.Placement;
		Comp->SetRelativeTransform(Fix * RathayugaCoords::PlacementTransform(P.X, P.Y, P.Z, P.W));
		Comp->SetSkeletalMeshAsset(Spawn.Mesh);
		Comp->SetCollisionProfileName(UCollisionProfile::NoCollision_ProfileName);
		Comp->VisibilityBasedAnimTickOption = EVisibilityBasedAnimTickOption::OnlyTickPoseWhenRendered;
		Comp->RegisterComponent();
		if (Spawn.Anim != nullptr)
		{
			Comp->PlayAnimation(Spawn.Anim, true);
		}
		Built.Add(Comp);
		++Animals;
	}
	BuiltInstances += Animals;
	bBuilt = true;
	UE_LOG(LogRathayuga, Verbose, TEXT("Tile %s built: %d components, %d instances"), *TD->TileId, Built.Num(), BuiltInstances);
}
