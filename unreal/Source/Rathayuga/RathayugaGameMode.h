// The game mode of the open world (doc 17, "Game flow").
//
//  - The hero (ARathayugaCharacter) starts at the PlayerStart of the map, or, in a map without one, at the school of
//    arms of Hastinapura (StartXKm, StartYKm; DefaultGame.ini) high in the air until the ground streams in.
//  - Every map gets a tile streamer and an environment (sun, sky) if it has none.
//  - Smoke test for CI: -RathayugaSmokeTest=<seconds> [-RathayugaSmokeOut=<file.json>] runs the game for that long,
//    writes what happened (hero placed on the ground? how many tiles?) as JSON and quits.
//  - Pictures for CI: -RathayugaShots=<dir> spawns an ARathayugaShotDirector (RathayugaShots.h) that waits for the
//    world, takes the fixed screenshots, writes <dir>/report.json and quits. Without either flag nothing changes.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "RathayugaGameMode.generated.h"

UCLASS(Config = Game)
class RATHAYUGA_API ARathayugaGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	ARathayugaGameMode();

	/** Where a new game starts when the map has no PlayerStart (world km). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Config, Category = "Rathayuga|Start")
	double StartXKm = 8.68;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Config, Category = "Rathayuga|Start")
	double StartYKm = 9.28;

	/** Height above the origin the hero waits at for the ground (metres). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Config, Category = "Rathayuga|Start")
	float StartWaitHeightM = 150.f;

	/** The start position in Unreal centimetres. */
	UFUNCTION(BlueprintPure, Category = "Rathayuga|Start")
	FVector GetStartLocationUE() const;

	virtual void InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage) override;
	virtual void StartPlay() override;
	virtual void RestartPlayer(AController* NewPlayer) override;

private:
	float SmokeSeconds = 0.f;
	FString SmokeOutPath;
	FTimerHandle SmokeTimer;

	void EnsureWorldActors();
	void FinishSmokeTest();
};
