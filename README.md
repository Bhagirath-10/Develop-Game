# Rendered pictures

Run 1 of the workflow "Render pictures", from branch `game-pipeline` (commit 2cad66c9b22a15933d486fc7e6d4c5e482bb51c5).

![all pictures](renders/_sheet.jpg)

| picture | script | settings | time |
|---|---|---|---|
| city_aerial | city_shot.py | W=1280 H=720 SPP=96 CAM=-430,-330,105 TGT=40,30,25 LENS=30 AIR=0.00006 AIRH=120 SUN=8 SKY=1.0 ELEV=16 AZ=245 KELVIN=4400 EXP=0.1 | 171 s |
| city_map | city_shot.py | W=1280 H=720 SPP=48 ORTHO=800 TGT=60,0,0 AIR=0 SUN=5 SKY=0.6 ELEV=42 AZ=225 KELVIN=5200 EXP=-0.6 PEOPLE=0 HDRI=0 | 55 s |
| city_street | street.py | W=1280 H=720 SPP=96 NCAST=6 SUN=7 SKY=0.8 AIR=0.0004 ELEV=32 AZ=200 HAZ=285 KELVIN=4300 EXP=0.3 CAM=1.6,-44.2,1.75 TGT=-0.3,-10,1.9 LENS=35 FOC=6.3 | 563 s |
