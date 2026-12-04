// The one game module of RATHAYUGA (docs/design/17-unreal-engine.md, "Project layout").
using UnrealBuildTool;

public class Rathayuga : ModuleRules
{
	public Rathayuga(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;

		// The module keeps its headers next to the .cpp files (Source/Rathayuga/*.h); the tests in Tests/ include them by name.
		PublicIncludePaths.Add(ModuleDirectory);

		PublicDependencyModuleNames.AddRange(new string[]
		{
			"Core",
			"CoreUObject",
			"Engine",
			"InputCore",
			"EnhancedInput",
			"Json",
			"Slate",
			"SlateCore"
		});

		// RHI: the screenshot report names the graphics device and feature level (RathayugaShots.cpp).
		PrivateDependencyModuleNames.AddRange(new string[]
		{
			"RHI"
		});
	}
}
