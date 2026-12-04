// The hero's look and clips: see RathayugaHeroData.h.
#include "RathayugaHeroData.h"

const FRathayugaClip* URathayugaHeroData::FindClip(FName ClipName) const
{
	for (const FRathayugaClip& Clip : Clips)
	{
		if (Clip.Name == ClipName && Clip.Anim != nullptr)
		{
			return &Clip;
		}
	}
	return nullptr;
}

FSoftObjectPath URathayugaHeroData::DefaultAssetPath()
{
	return FSoftObjectPath(TEXT("/Game/Rathayuga/Imported/Characters/DA_Hero.DA_Hero"));
}
