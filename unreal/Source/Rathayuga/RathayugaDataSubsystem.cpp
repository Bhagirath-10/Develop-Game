// The game data of game/: see RathayugaDataSubsystem.h. Location resolution follows LocationDb.cs.
#include "RathayugaDataSubsystem.h"
#include "Rathayuga.h"
#include "Dom/JsonObject.h"
#include "Dom/JsonValue.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "HAL/FileManager.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"

namespace RathayugaDataLocal
{
	TSharedPtr<FJsonObject> ParseObject(const FString& JsonText)
	{
		TSharedPtr<FJsonObject> Root;
		const TSharedRef<TJsonReader<TCHAR>> Reader = TJsonReaderFactory<TCHAR>::Create(JsonText);
		if (!FJsonSerializer::Deserialize(Reader, Root) || !Root.IsValid())
		{
			return nullptr;
		}
		return Root;
	}

	FString Str(const TSharedPtr<FJsonObject>& O, const TCHAR* Field)
	{
		FString Out;
		if (O.IsValid())
		{
			O->TryGetStringField(Field, Out);
		}
		return Out;
	}

	double Num(const TSharedPtr<FJsonObject>& O, const TCHAR* Field, double Default = 0.0)
	{
		double Out = Default;
		if (O.IsValid() && O->TryGetNumberField(Field, Out))
		{
			return Out;
		}
		return Default;
	}

	const TArray<TSharedPtr<FJsonValue>>* Arr(const TSharedPtr<FJsonObject>& O, const TCHAR* Field)
	{
		const TArray<TSharedPtr<FJsonValue>>* Out = nullptr;
		if (O.IsValid() && O->TryGetArrayField(Field, Out))
		{
			return Out;
		}
		return nullptr;
	}

	TSharedPtr<FJsonObject> Obj(const TSharedPtr<FJsonObject>& Parent, const TCHAR* Field)
	{
		const TSharedPtr<FJsonObject>* Out = nullptr;
		if (Parent.IsValid() && Parent->TryGetObjectField(Field, Out) && Out != nullptr)
		{
			return *Out;
		}
		return nullptr;
	}

	/** "name": "x" or "name": { "en": "x", "hi": ... } -> "x". */
	FString Text(const TSharedPtr<FJsonObject>& Parent, const TCHAR* Field)
	{
		FString Plain;
		if (Parent.IsValid() && Parent->TryGetStringField(Field, Plain))
		{
			return Plain;
		}
		return Str(Obj(Parent, Field), TEXT("en"));
	}

	bool ReadNumberPair(const TArray<TSharedPtr<FJsonValue>>* Values, double& OutA, double& OutB)
	{
		if (Values == nullptr || Values->Num() < 2 || !(*Values)[0].IsValid() || !(*Values)[1].IsValid())
		{
			return false;
		}
		return (*Values)[0]->TryGetNumber(OutA) && (*Values)[1]->TryGetNumber(OutB);
	}

	/** "unity": "unity_x = (x_km - 8) * 1000, unity_z = (y_km - 8) * 1000 ..." -> 8 for Axis "x_km". */
	bool ReadOriginRule(const FString& Rule, const TCHAR* Axis, int32& OutValue)
	{
		const FString Key = FString::Printf(TEXT("(%s"), Axis);
		int32 At = Rule.Find(Key, ESearchCase::CaseSensitive);
		if (At == INDEX_NONE)
		{
			// also accept "( x_km" with a space
			At = Rule.Find(FString::Printf(TEXT("( %s"), Axis), ESearchCase::CaseSensitive);
			if (At == INDEX_NONE)
			{
				return false;
			}
		}
		int32 I = Rule.Find(Axis, ESearchCase::CaseSensitive, ESearchDir::FromStart, At) + FCString::Strlen(Axis);
		while (I < Rule.Len() && Rule[I] == TEXT(' '))
		{
			++I;
		}
		if (I >= Rule.Len() || Rule[I] != TEXT('-'))
		{
			return false;
		}
		++I;
		while (I < Rule.Len() && Rule[I] == TEXT(' '))
		{
			++I;
		}
		const int32 Start = I;
		if (I < Rule.Len() && Rule[I] == TEXT('-'))
		{
			++I;
		}
		while (I < Rule.Len() && FChar::IsDigit(Rule[I]))
		{
			++I;
		}
		if (I == Start)
		{
			return false;
		}
		OutValue = FCString::Atoi(*Rule.Mid(Start, I - Start));
		return true;
	}

	/** The anchor id of a location entry: "at" / "anchor" / "place" / "poi" / "settlement" / "of", as a string or { kind: id }. */
	FString AnchorOf(const TSharedPtr<FJsonObject>& Entry)
	{
		static const TCHAR* Keys[] = {TEXT("at"), TEXT("anchor"), TEXT("place"), TEXT("poi"), TEXT("settlement"), TEXT("of")};
		for (const TCHAR* Key : Keys)
		{
			const TSharedPtr<FJsonValue> Value = Entry->TryGetField(Key);
			if (!Value.IsValid())
			{
				continue;
			}
			FString Id;
			if (Value->TryGetString(Id) && !Id.IsEmpty())
			{
				return Id;
			}
			if (Value->Type == EJson::Object)
			{
				const TSharedPtr<FJsonObject> Inner = Value->AsObject();
				if (Inner.IsValid())
				{
					for (const TPair<FString, TSharedPtr<FJsonValue>>& Kv : Inner->Values)
					{
						if (Kv.Value.IsValid() && Kv.Value->TryGetString(Id) && !Id.IsEmpty())
						{
							return Id;
						}
					}
				}
			}
		}
		return FString();
	}

	struct FRawLocation
	{
		TSharedPtr<FJsonObject> Json;
		int32 Order = 0;
	};
}

FString FRathayugaGameData::FindDataDirectory()
{
	FString FromCommandLine;
	if (FParse::Value(FCommandLine::Get(), TEXT("RathayugaData="), FromCommandLine) && !FromCommandLine.IsEmpty())
	{
		return FromCommandLine;
	}
	const FString Candidates[] = {
		FPaths::Combine(FPaths::ProjectContentDir(), TEXT("GameData")),
		FPaths::Combine(FPaths::ProjectDir(), TEXT("../game")),
	};
	for (const FString& Dir : Candidates)
	{
		if (IFileManager::Get().FileExists(*FPaths::Combine(Dir, TEXT("characters/roster.json"))))
		{
			FString Full = Dir;
			FPaths::CollapseRelativeDirectories(Full);
			return Full;
		}
	}
	return FString();
}

bool FRathayugaGameData::LoadFromDirectory(const FString& Dir, TArray<FString>& OutErrors)
{
	SourceDirectory = Dir;
	bool bOk = true;
	auto LoadText = [&Dir, &OutErrors](const TCHAR* RelPath, FString& OutText) -> bool
	{
		const FString Path = FPaths::Combine(Dir, RelPath);
		if (!FFileHelper::LoadFileToString(OutText, *Path))
		{
			OutErrors.Add(FString::Printf(TEXT("cannot read %s"), *Path));
			return false;
		}
		return true;
	};

	FString Text;
	bOk &= LoadText(TEXT("characters/roster.json"), Text) && ParseRoster(Text, OutErrors);
	bOk &= LoadText(TEXT("world/regions.json"), Text) && ParseRegions(Text, OutErrors);
	bOk &= LoadText(TEXT("world/locations.json"), Text) && ParseLocations(Text, OutErrors);

	TArray<FString> MissionFiles;
	const FString MissionDir = FPaths::Combine(Dir, TEXT("missions"));
	IFileManager::Get().FindFiles(MissionFiles, *FPaths::Combine(MissionDir, TEXT("*.json")), true, false);
	MissionFiles.Sort();
	for (const FString& File : MissionFiles)
	{
		FString MissionText;
		if (FFileHelper::LoadFileToString(MissionText, *FPaths::Combine(MissionDir, File)))
		{
			bOk &= ParseMission(MissionText, File, OutErrors);
		}
		else
		{
			OutErrors.Add(FString::Printf(TEXT("cannot read missions/%s"), *File));
			bOk = false;
		}
	}
	bLoaded = bOk;
	return bOk;
}

bool FRathayugaGameData::ParseRoster(const FString& JsonText, TArray<FString>& OutErrors)
{
	using namespace RathayugaDataLocal;
	const TSharedPtr<FJsonObject> Root = ParseObject(JsonText);
	const TArray<TSharedPtr<FJsonValue>>* List = Arr(Root, TEXT("characters"));
	if (List == nullptr)
	{
		OutErrors.Add(TEXT("roster.json: no 'characters' list"));
		return false;
	}
	Characters.Reset();
	CharacterIndex.Reset();
	for (const TSharedPtr<FJsonValue>& Value : *List)
	{
		const TSharedPtr<FJsonObject> C = Value.IsValid() ? Value->AsObject() : nullptr;
		if (!C.IsValid())
		{
			continue;
		}
		FRathayugaCharacterInfo Info;
		Info.Id = Str(C, TEXT("id"));
		if (Info.Id.IsEmpty() || CharacterIndex.Contains(Info.Id))
		{
			OutErrors.Add(FString::Printf(TEXT("roster.json: empty or duplicate id '%s'"), *Info.Id));
			continue;
		}
		Info.Name = Text(C, TEXT("name"));
		Info.Faction = Str(C, TEXT("faction"));
		C->TryGetBoolField(TEXT("playable"), Info.bPlayable);
		Info.HeightCm = FMath::RoundToInt32(Num(C, TEXT("height_cm")));
		if (const TArray<TSharedPtr<FJsonValue>>* Chapters = Arr(C, TEXT("chapters")))
		{
			for (const TSharedPtr<FJsonValue>& Ch : *Chapters)
			{
				double N = 0.0;
				if (Ch.IsValid() && Ch->TryGetNumber(N))
				{
					Info.Chapters.Add(FMath::RoundToInt32(N));
				}
			}
		}
		CharacterIndex.Add(Info.Id, Characters.Add(Info));
	}
	return Characters.Num() > 0;
}

bool FRathayugaGameData::ParseRegions(const FString& JsonText, TArray<FString>& OutErrors)
{
	using namespace RathayugaDataLocal;
	const TSharedPtr<FJsonObject> Root = ParseObject(JsonText);
	if (!Root.IsValid())
	{
		OutErrors.Add(TEXT("regions.json: not a JSON object"));
		return false;
	}

	// The origin: map.origin.unity_origin_km [x, y], else the rule text "unity_x = (x_km - 8) * 1000 ...".
	OriginXKm = RathayugaCoords::DefaultOriginXKm;
	OriginYKm = RathayugaCoords::DefaultOriginYKm;
	const TSharedPtr<FJsonObject> Origin = Obj(Obj(Root, TEXT("map")), TEXT("origin"));
	double PairX = 0.0;
	double PairY = 0.0;
	if (ReadNumberPair(Arr(Origin, TEXT("unity_origin_km")), PairX, PairY))
	{
		OriginXKm = FMath::RoundToInt32(PairX);
		OriginYKm = FMath::RoundToInt32(PairY);
	}
	else
	{
		const FString Rule = Str(Origin, TEXT("unity"));
		int32 RX = 0;
		int32 RY = 0;
		if (ReadOriginRule(Rule, TEXT("x_km"), RX) && ReadOriginRule(Rule, TEXT("y_km"), RY))
		{
			OriginXKm = RX;
			OriginYKm = RY;
		}
	}

	Tiles.Reset();
	TileIndex.Reset();
	TileSet.Reset();
	if (const TArray<TSharedPtr<FJsonValue>>* TileList = Arr(Root, TEXT("tiles")))
	{
		for (const TSharedPtr<FJsonValue>& Value : *TileList)
		{
			const TSharedPtr<FJsonObject> T = Value.IsValid() ? Value->AsObject() : nullptr;
			if (!T.IsValid())
			{
				continue;
			}
			FRathayugaTileInfo Info;
			Info.Id = Str(T, TEXT("id"));
			Info.X = FMath::RoundToInt32(Num(T, TEXT("x")));
			Info.Y = FMath::RoundToInt32(Num(T, TEXT("y")));
			Info.Biome = Str(T, TEXT("biome"));
			Info.Region = Str(T, TEXT("region"));
			Info.Map = Str(T, TEXT("map"));
			if (Info.Id.IsEmpty())
			{
				Info.Id = RathayugaCoords::MakeTileId(Info.X, Info.Y);
			}
			if (TileIndex.Contains(Info.Id))
			{
				OutErrors.Add(FString::Printf(TEXT("regions.json: duplicate tile %s"), *Info.Id));
				continue;
			}
			TileSet.Add(FIntPoint(Info.X, Info.Y));
			TileIndex.Add(Info.Id, Tiles.Add(Info));
		}
	}

	Places.Reset();
	PlaceIndex.Reset();
	if (const TArray<TSharedPtr<FJsonValue>>* Regions = Arr(Root, TEXT("regions")))
	{
		for (const TSharedPtr<FJsonValue>& RegionValue : *Regions)
		{
			const TSharedPtr<FJsonObject> Region = RegionValue.IsValid() ? RegionValue->AsObject() : nullptr;
			if (!Region.IsValid())
			{
				continue;
			}
			const FString RegionId = Str(Region, TEXT("id"));
			for (const TCHAR* ListName : {TEXT("settlements"), TEXT("poi")})
			{
				const TArray<TSharedPtr<FJsonValue>>* List = Arr(Region, ListName);
				if (List == nullptr)
				{
					continue;
				}
				for (const TSharedPtr<FJsonValue>& PlaceValue : *List)
				{
					const TSharedPtr<FJsonObject> P = PlaceValue.IsValid() ? PlaceValue->AsObject() : nullptr;
					FRathayugaPlaceInfo Info;
					Info.Id = Str(P, TEXT("id"));
					if (Info.Id.IsEmpty() || !ReadNumberPair(Arr(P, TEXT("pos_km")), Info.XKm, Info.YKm))
					{
						continue;
					}
					if (PlaceIndex.Contains(Info.Id))
					{
						continue;   // the first one wins, as WorldMap.cs
					}
					Info.Name = Text(P, TEXT("name"));
					Info.Kind = Str(P, TEXT("kind"));
					Info.Region = RegionId;
					Info.bSettlement = FCString::Strcmp(ListName, TEXT("settlements")) == 0;
					PlaceIndex.Add(Info.Id, Places.Add(Info));
				}
			}
		}
	}
	if (Tiles.Num() == 0)
	{
		OutErrors.Add(TEXT("regions.json: no tiles"));
		return false;
	}
	return true;
}

bool FRathayugaGameData::ParseLocations(const FString& JsonText, TArray<FString>& OutErrors)
{
	using namespace RathayugaDataLocal;
	const TSharedPtr<FJsonObject> Root = ParseObject(JsonText);
	if (!Root.IsValid())
	{
		OutErrors.Add(TEXT("locations.json: not a JSON object"));
		return false;
	}

	// 1. The raw entries by id (a list of { "id": ... } or an object keyed by id).
	TMap<FString, FRawLocation> Raw;
	TArray<FString> Order;
	if (const TArray<TSharedPtr<FJsonValue>>* List = Arr(Root, TEXT("locations")))
	{
		for (const TSharedPtr<FJsonValue>& Value : *List)
		{
			const TSharedPtr<FJsonObject> E = Value.IsValid() ? Value->AsObject() : nullptr;
			const FString Id = Str(E, TEXT("id"));
			if (Id.IsEmpty() || Raw.Contains(Id))
			{
				OutErrors.Add(FString::Printf(TEXT("locations.json: empty or duplicate id '%s'"), *Id));
				continue;
			}
			FRawLocation R;
			R.Json = E;
			R.Order = Order.Add(Id);
			Raw.Add(Id, R);
		}
	}
	else if (const TSharedPtr<FJsonObject> Keyed = Obj(Root, TEXT("locations")))
	{
		for (const TPair<FString, TSharedPtr<FJsonValue>>& Kv : Keyed->Values)
		{
			const TSharedPtr<FJsonObject> E = Kv.Value.IsValid() ? Kv.Value->AsObject() : nullptr;
			if (!E.IsValid())
			{
				continue;
			}
			FRawLocation R;
			R.Json = E;
			R.Order = Order.Add(Kv.Key);
			Raw.Add(Kv.Key, R);
		}
	}
	else
	{
		OutErrors.Add(TEXT("locations.json: no 'locations' list or object"));
		return false;
	}

	// 2. Resolve each one; anchors may be other loc_ entries, so this recurses with a loop guard.
	TMap<FString, FRathayugaLocationInfo> Done;
	TSet<FString> Resolving;
	Problems.Reset();
	TFunction<bool(const FString&, FRathayugaLocationInfo&)> Resolve;
	Resolve = [this, &Raw, &Done, &Resolving, &Resolve](const FString& Id, FRathayugaLocationInfo& Out) -> bool
	{
		if (const FRathayugaLocationInfo* Found = Done.Find(Id))
		{
			Out = *Found;
			return true;
		}
		const FRawLocation* R = Raw.Find(Id);
		if (R == nullptr || !R->Json.IsValid())
		{
			return false;
		}
		if (Resolving.Contains(Id))
		{
			Problems.Add(Id + TEXT(": its anchors make a loop"));
			return false;
		}
		Resolving.Add(Id);
		const TSharedPtr<FJsonObject> E = R->Json;
		FRathayugaLocationInfo Info;
		Info.Id = Id;
		Info.Name = Text(E, TEXT("name"));
		Info.Kind = Str(E, TEXT("kind"));
		Info.RadiusM = Num(E, TEXT("radius_m"));

		double BaseX = 0.0;
		double BaseY = 0.0;
		float BaseZ = 0.f;
		bool bOk = false;
		if (ReadNumberPair(Arr(E, TEXT("pos_km")), BaseX, BaseY))
		{
			bOk = true;
		}
		else
		{
			Info.AnchorId = AnchorOf(E);
			if (const FRathayugaPlaceInfo* Place = FindPlace(Info.AnchorId))
			{
				BaseX = Place->XKm;
				BaseY = Place->YKm;
				bOk = true;
			}
			else if (!Info.AnchorId.IsEmpty())
			{
				FRathayugaLocationInfo Anchor;
				if (Resolve(Info.AnchorId, Anchor))
				{
					BaseX = Anchor.XKm;
					BaseY = Anchor.YKm;
					BaseZ = Anchor.ZM;
					bOk = true;
				}
			}
		}
		Resolving.Remove(Id);
		if (!bOk)
		{
			Problems.Add(FString::Printf(TEXT("%s: unknown anchor '%s'"), *Id, *Info.AnchorId));
			return false;
		}

		// Offset in metres: [east, north, up?] or { "east", "north", "up" }.
		double East = 0.0;
		double North = 0.0;
		double Up = 0.0;
		if (const TArray<TSharedPtr<FJsonValue>>* Offset = Arr(E, TEXT("offset_m")))
		{
			ReadNumberPair(Offset, East, North);
			if (Offset->Num() >= 3 && (*Offset)[2].IsValid())
			{
				(*Offset)[2]->TryGetNumber(Up);
			}
		}
		else if (const TSharedPtr<FJsonObject> OffsetObj = Obj(E, TEXT("offset_m")))
		{
			East = Num(OffsetObj, TEXT("east"));
			North = Num(OffsetObj, TEXT("north"));
			Up = Num(OffsetObj, TEXT("up"));
		}
		const FRathayugaWorldPos P = FRathayugaWorldPos(BaseX, BaseY, BaseZ).OffsetM(East, North, static_cast<float>(Up));
		Info.XKm = P.XKm;
		Info.YKm = P.YKm;
		Info.ZM = P.ZM;
		double ZM = 0.0;
		if (E->TryGetNumberField(TEXT("z_m"), ZM))
		{
			Info.ZM = static_cast<float>(ZM);
		}
		Done.Add(Id, Info);
		Out = Info;
		return true;
	};

	Locations.Reset();
	LocationIndex.Reset();
	for (const FString& Id : Order)
	{
		FRathayugaLocationInfo Info;
		if (Resolve(Id, Info))
		{
			LocationIndex.Add(Id, Locations.Add(Info));
		}
	}
	return true;
}

bool FRathayugaGameData::ParseMission(const FString& JsonText, const FString& SourceName, TArray<FString>& OutErrors)
{
	using namespace RathayugaDataLocal;
	const TSharedPtr<FJsonObject> Root = ParseObject(JsonText);
	if (!Root.IsValid())
	{
		OutErrors.Add(FString::Printf(TEXT("missions/%s: not a JSON object"), *SourceName));
		return false;
	}
	FRathayugaMissionInfo Info;
	Info.Id = Str(Root, TEXT("id"));
	if (Info.Id.IsEmpty() || MissionIndex.Contains(Info.Id))
	{
		OutErrors.Add(FString::Printf(TEXT("missions/%s: empty or duplicate id '%s'"), *SourceName, *Info.Id));
		return false;
	}
	Info.Kind = Str(Root, TEXT("kind"));
	Info.Title = Text(Root, TEXT("title"));
	Info.Chapter = FMath::RoundToInt32(Num(Root, TEXT("chapter")));
	const TSharedPtr<FJsonObject> Giver = Obj(Root, TEXT("giver"));
	Info.GiverNpc = Str(Giver, TEXT("npc"));
	Info.GiverLocation = Str(Giver, TEXT("location"));
	Info.StartStage = Str(Root, TEXT("start_stage"));
	if (const TArray<TSharedPtr<FJsonValue>>* Stages = Arr(Root, TEXT("stages")))
	{
		for (const TSharedPtr<FJsonValue>& StageValue : *Stages)
		{
			const TSharedPtr<FJsonObject> Stage = StageValue.IsValid() ? StageValue->AsObject() : nullptr;
			const FString StageId = Str(Stage, TEXT("id"));
			if (!StageId.IsEmpty())
			{
				Info.Stages.Add(StageId);
			}
		}
	}
	MissionIndex.Add(Info.Id, Missions.Add(Info));
	return true;
}

const FRathayugaCharacterInfo* FRathayugaGameData::FindCharacter(const FString& Id) const
{
	const int32* I = CharacterIndex.Find(Id);
	return I ? &Characters[*I] : nullptr;
}

const FRathayugaPlaceInfo* FRathayugaGameData::FindPlace(const FString& Id) const
{
	const int32* I = PlaceIndex.Find(Id);
	return I ? &Places[*I] : nullptr;
}

const FRathayugaLocationInfo* FRathayugaGameData::FindLocation(const FString& Id) const
{
	const int32* I = LocationIndex.Find(Id);
	return I ? &Locations[*I] : nullptr;
}

const FRathayugaMissionInfo* FRathayugaGameData::FindMission(const FString& Id) const
{
	const int32* I = MissionIndex.Find(Id);
	return I ? &Missions[*I] : nullptr;
}

const FRathayugaTileInfo* FRathayugaGameData::FindTile(const FString& Id) const
{
	const int32* I = TileIndex.Find(Id);
	return I ? &Tiles[*I] : nullptr;
}

bool FRathayugaGameData::HasTile(int32 X, int32 Y) const
{
	return TileSet.Contains(FIntPoint(X, Y));
}

bool FRathayugaGameData::TryResolve(const FString& Id, FRathayugaWorldPos& OutPos) const
{
	if (const FRathayugaLocationInfo* L = FindLocation(Id))
	{
		OutPos = FRathayugaWorldPos(L->XKm, L->YKm, L->ZM);
		return true;
	}
	if (const FRathayugaPlaceInfo* P = FindPlace(Id))
	{
		OutPos = FRathayugaWorldPos(P->XKm, P->YKm, 0.f);
		return true;
	}
	return false;
}

// ---------------------------------------------------------------- the subsystem

void URathayugaDataSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);
	const FString Dir = FRathayugaGameData::FindDataDirectory();
	if (Dir.IsEmpty())
	{
		UE_LOG(LogRathayuga, Error, TEXT("Game data not found: run unreal/Scripts/sync_game_data.py (Content/GameData) or pass -RathayugaData=<dir>"));
		return;
	}
	TArray<FString> Errors;
	const double T0 = FPlatformTime::Seconds();
	const bool bOk = Data.LoadFromDirectory(Dir, Errors);
	for (const FString& E : Errors)
	{
		UE_LOG(LogRathayuga, Warning, TEXT("Game data: %s"), *E);
	}
	for (const FString& P : Data.Problems)
	{
		UE_LOG(LogRathayuga, Warning, TEXT("Location: %s"), *P);
	}
	UE_LOG(LogRathayuga, Display, TEXT("Game data %s from %s: %d characters, %d places, %d locations, %d missions, %d tiles, origin (%d, %d) km, %.2f s"),
		bOk ? TEXT("loaded") : TEXT("loaded WITH ERRORS"), *Dir, Data.Characters.Num(), Data.Places.Num(), Data.Locations.Num(),
		Data.Missions.Num(), Data.Tiles.Num(), Data.OriginXKm, Data.OriginYKm, FPlatformTime::Seconds() - T0);
}

void URathayugaDataSubsystem::Deinitialize()
{
	Data = FRathayugaGameData();
	Super::Deinitialize();
}

bool URathayugaDataSubsystem::FindCharacter(const FString& Id, FRathayugaCharacterInfo& OutInfo) const
{
	const FRathayugaCharacterInfo* C = Data.FindCharacter(Id);
	if (C != nullptr)
	{
		OutInfo = *C;
	}
	return C != nullptr;
}

TArray<FRathayugaCharacterInfo> URathayugaDataSubsystem::GetPlayableCharacters() const
{
	TArray<FRathayugaCharacterInfo> Out;
	for (const FRathayugaCharacterInfo& C : Data.Characters)
	{
		if (C.bPlayable)
		{
			Out.Add(C);
		}
	}
	return Out;
}

bool URathayugaDataSubsystem::FindLocation(const FString& Id, FRathayugaLocationInfo& OutInfo) const
{
	const FRathayugaLocationInfo* L = Data.FindLocation(Id);
	if (L != nullptr)
	{
		OutInfo = *L;
	}
	return L != nullptr;
}

bool URathayugaDataSubsystem::FindMission(const FString& Id, FRathayugaMissionInfo& OutInfo) const
{
	const FRathayugaMissionInfo* M = Data.FindMission(Id);
	if (M != nullptr)
	{
		OutInfo = *M;
	}
	return M != nullptr;
}

TArray<FRathayugaMissionInfo> URathayugaDataSubsystem::GetMissionsOfChapter(int32 Chapter) const
{
	TArray<FRathayugaMissionInfo> Out;
	for (const FRathayugaMissionInfo& M : Data.Missions)
	{
		if (M.Chapter == Chapter)
		{
			Out.Add(M);
		}
	}
	return Out;
}

bool URathayugaDataSubsystem::GetPlaceLocationUE(const FString& Id, FVector& OutLocation) const
{
	FRathayugaWorldPos P;
	if (!Data.TryResolve(Id, P))
	{
		return false;
	}
	OutLocation = RathayugaCoords::WorldToUE(P, Data.OriginXKm, Data.OriginYKm);
	return true;
}
