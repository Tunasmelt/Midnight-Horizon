# Plan: skies and places

Written 2026-12-27 from pictures of all six places at midday, golden hour and night. Built on 2026-12-27: the skies (FEAT-013) and three landmarks, an own roadside and moving things for every place (FEAT-014), with the recommended answers below, except that the hour only passes by itself when it is chosen under Hour. Still open: shore and waves, snow stripes, more and rounder trees; FEAT-002 already covers rock faces, soft contact shadows and light through water.

## What is wrong today
| Seen in the pictures | Where | Fixed by |
| --- | --- | --- |
| One sunset photo hangs over everything | five of six places | FEAT-013 |
| One midday cloud photo | harbour, coast, pass, mesa | FEAT-013 |
| Clouds stand still, sun never moves | everywhere | FEAT-013 |
| Night is black with a few dots, no moon | all but Neon Quarter | FEAT-013 |
| Rock layers are stretched, folds are flat triangles | Red Mesa, Whitepass | FEAT-002 |
| Same road, lamp and barrier | everywhere | FEAT-014 |
| Nothing to look forward to | everywhere | FEAT-014 |
| A harbour without water or ships | Harbour Works | FEAT-014 |
| The sea is white noise, with no waves or shore | Saltline Coast | FEAT-014 |
| Snow lies in the same long stripes, no tyre tracks | Whitepass | FEAT-014 |
| Few trees, and they are flat | Amberwood | FEAT-014 |

## Skies
| Place | Day | Golden hour | Night |
| --- | --- | --- | --- |
| Neon Quarter | Low grey lid, towers fading into it | Violet gaps between towers | Cloud lit from below by the signs, slow searchlights |
| Harbour Works | High thin cloud, gulls | Smoke and cranes against orange | Sodium haze, red lights on masts |
| Red Mesa | Hard blue, a few flat clouds, heat shimmer | Fire red, long cloud streets | Milky Way, large moon behind the rock |
| Saltline Coast | Tall white clouds out at sea | Sun setting into the water | Moon path on the sea, lighthouse sweep |
| Whitepass | Pale blue, cloud caught on the peaks | Pink light on the summits only | Northern lights, sharp stars |
| Amberwood | Soft cloud with light shafts | Low sun through the trunks | Ground mist, moon in and out of cloud |

How: keep the photos for colour, and add moving layers over them: two cloud layers drawn in the sky shader, a real moon, a denser star field, and per-place extras. No new downloads are needed for the first version.

## Places
| Place | Landmarks | Own road and roadside | Moving things |
| --- | --- | --- | --- |
| Neon Quarter | Elevated railway, giant screen, bridge between towers | Wet black asphalt, blue-white lamps, noise walls | Trains, steam, changing signs |
| Harbour Works | Suspension bridge, ship at the quay, gas holders | Concrete slabs with joints, tall mast lights | Cranes lifting, a ship leaving |
| Red Mesa | Rock arch, lonely petrol station, radio telescope | Sun-bleached surface, wooden posts, no lamps outside towns | Tumbleweed, a freight train, dust devils |
| Saltline Coast | Lighthouse, pier with a wheel, sea arch | Pale asphalt, white rails, palms in the median | Waves, sailing boats, gulls |
| Whitepass | Viaduct, ski lift, frozen fall | Snow poles, avalanche galleries | Ski lift, snow blowing off ridges, snowplough |
| Amberwood | Wooden covered bridge, lake, fire lookout | Leaf-strewn edges, timber rails | Falling leaves, deer at the tree line, birds |

## Order
| Step | What | Why here |
| --- | --- | --- |
| 1 | Night: moon, stars, brighter ground, the Milky Way and northern lights | Biggest gap for a game called Midnight Express |
| 2 | Drifting clouds and a sky per place | Changes every minute of driving |
| 3 | Water: sea, shore, harbour basin | Two places need it |
| 4 | Landmarks, one place at a time | Slowest part. Start with Red Mesa and Whitepass, with FEAT-002 rock work |
| 5 | Own road and roadside, snow tracks | Builds on the landmarks |
| 6 | Hours that pass by themselves, weather seen coming | Needs steps 1 and 2 |

Each step is driven in the browser and photographed in all six places before the next starts.

## Decisions for the owner
| Question | Recommended |
| --- | --- |
| Start with night or with one whole place? | Night: every place gains at once |
| Should the hour pass by itself in Journey? | Yes, a day in about 48 minutes, with a switch to hold it |
| New models: built from simple shapes in code, or found under free licences? | Code for bridges, piers and railways; free models (CC0) for ship, train and deer |
