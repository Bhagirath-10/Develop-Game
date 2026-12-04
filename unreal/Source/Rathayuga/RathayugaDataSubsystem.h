// The game data of game/ (engine-neutral JSON) inside Unreal.
//
// The JSON files are not Unreal assets. unreal/Scripts/sync_game_data.py copies game/ (minified) to
// unreal/Content/GameData, and DefaultGame.ini stages that folder into every package (DirectoriesToAlwaysStageAsUFS,
// so it lives in the .pak / IoStore container on every platform, Android included). In the editor the loader also
// falls back to ../game (the repository folder) when Content/GameData was not synced.
//
// FRathayugaGameData is plain C++ (testable without a game instance); URathayugaDataSubsystem owns one per game and
// exposes it to C++ and Blueprints.
#pragma once

#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "RathayugaCoords.h"
#include "RathayugaDataSubsystem.generated.h"

/** One named character of game/characters/roster.json. */
USTRUCT(BlueprintType)
struct RATHAYUGA_API FRathayugaCharacterInfo
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Id;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Name;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Faction;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	bool bPlayable = false;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	int32 HeightCm = 0;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	TArray<int32> Chapters;
};

/** A settlement or point of interest of game/world/regions.json. */
USTRUCT(BlueprintType)
struct RATHAYUGA_API FRathayugaPlaceInfo
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Id;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Name;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Kind;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Region;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	bool bSettlement = false;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	double XKm = 0.0;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	double YKm = 0.0;
};

/** One mission place "loc_..." of game/world/locations.json, resolved to world km (anchor + offset). */
USTRUCT(BlueprintType)
struct RATHAYUGA_API FRathayugaLocationInfo
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Id;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Name;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Kind;

	/** The settlement, POI or other loc_ it is measured from (empty when the file gives pos_km). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString AnchorId;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	double XKm = 0.0;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	double YKm = 0.0;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	float ZM = 0.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	double RadiusM = 0.0;
};

/** The header of one mission file of game/missions (the runner itself is ported later, doc 17 porting plan). */
USTRUCT(BlueprintType)
struct RATHAYUGA_API FRathayugaMissionInfo
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Id;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Kind;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Title;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	int32 Chapter = 0;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString GiverNpc;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString GiverLocation;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString StartStage;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	TArray<FString> Stages;
};

/** One 1 km tile of game/world/regions.json. */
USTRUCT(BlueprintType)
struct RATHAYUGA_API FRathayugaTileInfo
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Id;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	int32 X = 0;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	int32 Y = 0;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Biome;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Region;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Data")
	FString Map;
};

/** All the data, in plain C++. Load once; read-only afterwards. */
class RATHAYUGA_API FRathayugaGameData
{
public:
	/** Folder that holds characters/, world/ and missions/: -RathayugaData=<dir>, Content/GameData, or ../game. Empty if none. */
	static FString FindDataDirectory();

	/** Loads roster, regions, locations and every mission file under Dir. False when a required file is missing or broken. */
	bool LoadFromDirectory(const FString& Dir, TArray<FString>& OutErrors);

	bool ParseRoster(const FString& JsonText, TArray<FString>& OutErrors);
	/** regions.json: tiles, settlements, POIs and the origin rule. */
	bool ParseRegions(const FString& JsonText, TArray<FString>& OutErrors);
	/** locations.json; call after ParseRegions (the anchors are its places). Unresolved entries go to Problems. */
	bool ParseLocations(const FString& JsonText, TArray<FString>& OutErrors);
	bool ParseMission(const FString& JsonText, const FString& SourceName, TArray<FString>& OutErrors);

	const FRathayugaCharacterInfo* FindCharacter(const FString& Id) const;
	const FRathayugaPlaceInfo* FindPlace(const FString& Id) const;
	const FRathayugaLocationInfo* FindLocation(const FString& Id) const;
	const FRathayugaMissionInfo* FindMission(const FString& Id) const;
	const FRathayugaTileInfo* FindTile(const FString& Id) const;
	bool HasTile(int32 X, int32 Y) const;
	/** World position of a loc_ id, or of a settlement / POI id. */
	bool TryResolve(const FString& Id, FRathayugaWorldPos& OutPos) const;

	bool IsLoaded() const { return bLoaded; }

	TArray<FRathayugaCharacterInfo> Characters;
	TArray<FRathayugaPlaceInfo> Places;
	TArray<FRathayugaLocationInfo> Locations;
	TArray<FRathayugaMissionInfo> Missions;
	TArray<FRathayugaTileInfo> Tiles;
	/** Location entries that could not be resolved, as readable lines. */
	TArray<FString> Problems;
	/** The Unreal origin in km read from regions.json (map.origin), 8, 8 when the file does not say. */
	int32 OriginXKm = RathayugaCoords::DefaultOriginXKm;
	int32 OriginYKm = RathayugaCoords::DefaultOriginYKm;
	FString SourceDirectory;

private:
	TMap<FString, int32> CharacterIndex;
	TMap<FString, int32> PlaceIndex;
	TMap<FString, int32> LocationIndex;
	TMap<FString, int32> MissionIndex;
	TMap<FString, int32> TileIndex;
	TSet<FIntPoint> TileSet;
	bool bLoaded = false;
};

/** Loads game/ once per game instance and answers questions about it. */
UCLASS()
class RATHAYUGA_API URathayugaDataSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()

public:
	virtual void Initialize(FSubsystemCollectionBase& Collection) override;
	virtual void Deinitialize() override;

	/** The data in plain C++. */
	const FRathayugaGameData& GetData() const { return Data; }

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Data")
	bool IsDataLoaded() const { return Data.IsLoaded(); }

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Data")
	FString GetDataDirectory() const { return Data.SourceDirectory; }

	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Data")
	bool FindCharacter(const FString& Id, FRathayugaCharacterInfo& OutInfo) const;

	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Data")
	TArray<FRathayugaCharacterInfo> GetPlayableCharacters() const;

	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Data")
	bool FindLocation(const FString& Id, FRathayugaLocationInfo& OutInfo) const;

	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Data")
	bool FindMission(const FString& Id, FRathayugaMissionInfo& OutInfo) const;

	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Data")
	TArray<FRathayugaMissionInfo> GetMissionsOfChapter(int32 Chapter) const;

	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Data")
	TArray<FRathayugaTileInfo> GetTiles() const { return Data.Tiles; }

	/** Unreal position (cm) of a loc_, settlement or POI id; false when unknown. */
	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Data")
	bool GetPlaceLocationUE(const FString& Id, FVector& OutLocation) const;

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Data")
	int32 GetCharacterCount() const { return Data.Characters.Num(); }

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Data")
	int32 GetLocationCount() const { return Data.Locations.Num(); }

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Data")
	int32 GetMissionCount() const { return Data.Missions.Num(); }

private:
	FRathayugaGameData Data;
};
