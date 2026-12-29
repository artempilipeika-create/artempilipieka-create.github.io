'use strict';

/*
 Martin Forest -> BAZIS native importer v9.9.59 AKS HANDLES + LIRA-1707/1708 + Z1 + WARDROBE SURROUNDS + MEZZANINE + DOOR TIP-ON + PRIME DRAWERS + PRIME HINGES + PVC + PANEL MACHINING + WARDROBE BLOCKS + INSET HANDLES + WARDROBE DOORS + RODS + MULTIPLE LIBRARY FOLDERS + UPPER MOUNT RAILS + DEPTH + UPPER VITRINES + CORNERS + CARCASSES + NATIVE PROFILES + UNIVERSAL SEARCH + SOURCE PINS + MATERIAL NAMES + NMD2 + XZ0 + MATERIAL CHECK + NOTES + GLASS + TEXTURES (2026-10-29)
 v9.9.105: preserve wardrobe hardware occurrence IDs for post-import comparison.
 v9.9.104: checked through openings with native arcs and per-segment PVC.
 v9.9.103: retain original blank identifiers for the optional local return report.
 v9.9.102: drawer sides in 16 mm board and unedged inset 4 mm HDF bottoms.
 v9.9.101: catalogue PVC on individual contour sides and explicit panel grain direction.
 v9.9.100: one-piece side posts overlapping the ends of a flush ceiling trim.
 v9.9.95: removable hood screens with AKS 38440 catches and keepers.
 v9.9.93: short edged fronts above or below a built-in oven.
 v9.9.92: through contours for built-in hoods, air ducts and narrow side bays.
 v9.9.91: matching PVC trim and pre-milling on production panels, including donor edges.
 v9.9.90: half-millimetre finished sizes for individual panels and drawer spacers.
 v9.9.89: exact shared plinths, pull-out fronts and fractional worktop ends.
 v9.9.88: pinned CRISTALLO, EXPANDO T, folding pair and mezzanine mounting.
 v9.9.87: matched catalogue tapes for wardrobe and kitchen panels.
 v9.9.86: verified short paths for 79B9550 and LEGRABOX sink drawers.
 v9.9.85: verified Blum 155, 107 and MINI hinges and H0 mounting plates.
 v9.9.84: AKS FOCUS / ICON blind-corner baskets and four bottom pilots.
 v9.9.83: install the combined Blum 79B9550 and 173L6130 H3 blind hinge.
 v9.9.82: ordered cabinet blocks and shared marks, 100 mm worktop ties.
 v9.9.81: native R15 euro joints with independent countertop depths.
 v9.9.80: continuous part positions in numeric module order across the whole import.
 v9.9.79: restart part positions per module, preserve drawing IDs and set drawer fronts to vertical grain.
 v9.9.78: hidden drawers behind kitchen fronts and the 24 internal AQ LineBox assemblies.
 v9.9.77: resolve both Blum LEGRABOX C 550 assemblies and preserve their front datum.
 v9.9.76: build and verify both purchased AKS 123728 rails on wall hangers.
 v9.9.75: preserve half-millimetre lengths on the two VMUD return strips.
 v9.9.74: AKS cabinet hangers and rear panel openings.
 v9.9.73: AKS FLAT LINE / NORWIG pull-out drying kits in either drawer.
 v9.9.72: place the outer feet of lower kitchen cabinets 50 mm from the sides.
 v9.9.71: fit the kitchen pull-outs and two direct drawer runner fragments.
 v9.9.70: install 61 pinned two-tier wall dish racks and fit their side mounts to 18 mm panels.
 v9.9.69: keep the fitted hardware of pinned drawer kits out of the panel numbering and drilling report.
 v9.9.68: bind workshop release drilling to the exact export file used by BAZIS.
 v9.9.67: assemble kitchen lofts with independent top hinges and gas springs; keep module positions during native numbering.
 v9.9.61: install exact FOCUS/ICON column fragments and their mounting templates.
 v9.9.60: number assembly units and panels and publish native drilling for private constructor orders.
 v9.9.57: preserve half-millimetre corner face strip widths for 50 x 50 junctions.
 v9.9.56: edge-band every outer contour segment of shaped sink-cabinet boards.
 v9.9.55: mount blind-corner hinges on the inside and omit the former false-front fixing battens.
 v9.9.54: cut mating Gola ends at 45 degrees and form the workshop false-panel steps.
 v9.9.53: cut each rectangular standard worktop panel to the depth of its own run.
 v9.9.52: place the selected wardrobe mechanisms from verified AKS fragments.
 v9.9.51: place the selected AKS surface pull from its original fragment and verify its two mounting holes.
 v9.9.50: fit the LIRA-1707 rail and separate diffuser to the panel groove.
 v9.9.49: fit the original AKS LIRA-1708 to each panel groove.
 v9.9.48: fit the four mitred Z1 profiles and original glass to the finished leaf.
 v9.9.47: install individual Blum door hinges and their separate cabinet mounting plates.
 v9.9.46: load original Z1 source bytes for current and prior wardrobe exports.
 v9.9.45: import elastic Z1 glass fronts and their signed narrow-frame Blum fittings.
 v9.9.44: fit workshop side fillers and ceiling caps using their actual panel outlines.
 v9.9.43: identify incompatible versions, wrong project formats and empty exports before model changes.
 v9.9.15: place rigid room sockets relative to furniture.
 v9.9.14: retain previously selected FR3D folders and combine source searches.
 v9.9.13: restore mounting rail anchors for all 22 upper corner/vitrine sources.
 v9.9.11: allow native upper depth 250–600 mm with 3 mm rear frame inset.
 v9.9.10: preserve native frame placement for 22 upper glass and corner sources.
 v9.9.9: support 80 mm rails and tall unedged HDF 3/4 mm rear panels.
 v9.9.8: native rectangular blanks and four-edge PVC mapping.
 v9.9.7: repair signed Gola extrusion lengths and upper mounting rail anchors; verify after Commit.
 v9.9.6: choose and remember one library root; search all subfolders, including junctions.
 v9.9.5: preserve saved source identities; report actual mismatching hashes; never replace library FR3D.
 v9.9.4: preserve complete catalogue material names, including 605 PO / 890 PO suffixes.
 v9.9.3: bind the reviewed НМД2-600.(2).fr3d; upgrade only its known prior production SHA.
 Exact source hash validation remains mandatory.
 v9.9.2: align global assembly minimum X/Z to 0; preserve Y and relative transforms.
 Verify assigned materials by native readback, retain 18/16/3 mm thickness rules.
 Native runtime confirmation is required; user confirmed X-only v9.9.1.
 Recursively resolve FR3D subfolders.
 v9.8.1: corrected D2 handle donor, accurate version label and source mismatch details.
 v9.8.0: 12 verified upper handleless/push donors, rear frame inset 3 mm.
 v9.7.2: preserve AQ helper surfaces; use the selected 16 mm drawer board material.
 Thickness fix: metal drawer boards never fall back to the 18 mm carcass SKU.
 v9.7.1: preserve glass and Z1, bind exact verified local textures; retain v9.4.3 notes.
 v9.4.3: accept a new model's native TModelLimits frame and temporary МодельNN title.
 Recognize the frame by native type, never by its display name. Keep it unchanged.
 Один JS: последний *.mf-bazis.json из Загрузок -> FR3D -> заметки -> окно просмотра.
 Установка: заменить содержимое единственного действующего импортёра этим файлом.
 Перед заменой сохранить старый JS вне Scripts. Не устанавливать второй импортёр.
 Запускать в новой пустой несохранённой модели. B3D сохраняется пользователем.
 Окно «Заметки Martin Forest» — просмотр прочитанного из модели текста;
 это отдельная форма скрипта, не вызов штатного редактора «Изделие → Заметки».
 Проверки кода выполнялись с имитацией API; новое окно требует проверки на ПК.
 v9.3: all six verified upper donors use a 320 mm frame and 317 mm carcass.
 SHA-256 profiles are measured from each exact original FR3D, including dryers.
 Fix: use the measured elastic frame's bottom centre, not the FR3D insertion
 origin, as the scene anchor. Re-measure AFTER resize; no delta-only guessing.
 Scene X/Z rotation is the negative of a right-handed rotation about BAZIS Y.
 Rotate first, translate last, then verify the anchor and all three basis axes.
 Native FR3D panels, fittings and elastic behaviour are retained.
 Source files are read-only and must match the exported SHA-256 when supplied.
 API: https://cdn.bazissoft.ru/documentation/ru/BAZIS-Script_functions.html
 v9.4 base: read the site's project_note / items[].production_note from the selected JSON;
 native runtime/save-reopen verification is still REQUIRED;
 preserve existing FR3D notes, provide explicit diagnostics and UTF-8 TXT safety copy.
*/

const fs = require('fs');
const path = require('path');
let crypto = null;
try { crypto = require('crypto'); } catch (_) {}

// Optional manual override; normally choose the common folder in the BAZIS dialog.
const LIBRARY_ROOT = '';
// Previous location is only the first dialog suggestion, never a forced search root.
const DEFAULT_LIBRARY_ROOT = String.raw`D:\BAZIS MEBEL 25\#_Фрагменты\#_Библиотека кухонь\#_ Каталог для МПЛ\Модули Для Мартин форест`;
// Optional explicit export folder for a browser configured outside Windows Downloads.
// Leave empty to use standard Downloads / Загрузки and OneDrive download folders.
const EXPORT_FOLDER = '';
// Global X coordinate of the leftmost native bound of the WHOLE assembly, in mm.
const ASSEMBLY_LEFT_X_MM = 0;
// Minimum native global Z bound of the whole assembly, in mm. Y stays unchanged.
const ASSEMBLY_MIN_Z_MM = 0;
// Texture source is read-only. Only the imported model receives new paths.
const TEXTURE_ROOT = String.raw`D:\BAZIS MEBEL 25\#_Текстуры материалов`;
const VITRINE_GLASS_SOURCES = new Set(["076d752ac1cf119230d8db984f76fc74e82e7b14828472436daf1ef0484f1259", "104baef026a61709d71314d5f31e5bd11a84bfbb728109686131f7b1b13ddb37", "1109a1bd41e06794e2a8f189dab1ca3835e65e1925706e8b0fc7926258edeb6b", "298ec5f7d35c1d45a895e17200e03b69d511b84a6ce578eb1046315f36629af1", "4b283b9bdf5564de069de644b3f669acd21034c08d54a9206430732d8aaa3baf", "54b9c4cbcb76c73e4c9a81ff2da3dd183af44f4908cccca6dfdda1a0c9eb6b90", "605a0bfbc114fc4ba57857f77ca7f728e0d8ed7147380908e668a0e8ce7ab35a", "69ff72d5af283cccb1cf68f620525badaa113a0d946ba36566c2a01a921c234c", "7ed7202afb11dec8cf9f188ef5bd1cf2278326ba0997edfb93477ced39f774fb", "9f3d56c0117949747b8c0190832a2e716e0da5b0ca46f1403f894f0565eb7947", "c897428ff8730054b986035423aa3ff6dbac4e737eb6c4a515870cce86b2a040", "c8d619028d9d7cf9f429c4e6855672144083e74fe469759b18e1e04bbdc4351c", "c917ea2f3d9c2c03e271f23682f5f98d8a71f112d2881bfaf1e8b730dae70697", "eac900b6f7c150becec4d6203d8c1870c6eec81b57a6ac241f1150fddb9bd57e"]);
// Exact catalogue identities and source SHA-256 (original uploads / read-only local collector). Never hash a web preview in place of the BAZIS original.
const NATIVE_TEXTURE_BINDINGS = {"84d5b0c8-3cc8-5059-90cb-11420d5ef1f2":{"article":"100 SWN","material_id":"9d0e02f3-bd88-5123-9304-ad48555a599e","name":"ЛДСП BYSPAN 18мм Бодега 100 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\100 SWN.jpg","sha256":"4c23ade7622e25eaee979f794d89913d7953feb6973c42f6cff5cc3ed1cfa46c"},"c9f2e373-b2c1-5854-99ff-09f06b04f340":{"article":"110 SWN","material_id":"ae84acdb-fc52-579e-8949-34ac89b27072","name":"ЛДСП BYSPAN 18мм Вяз Нанси 110 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\Вяз Нанси 110 SWN.jpg","sha256":"7ce3c43045c493f43184813a5a0ee58693ccdf007c5e156881021d35453ecf2c","expected_size_bytes":117232},"c64dd14b-b36a-5dc6-8d22-3adc3abc0390":{"article":"124 SWO","material_id":"501c59bd-1bb5-5f55-ab24-6d1715f40168","name":"ЛДСП BYSPAN 18мм Бук Бавария 124 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\124 SWO.jpg","sha256":"5154ec24bd08181b4182b603439a234bcb971c2da3b1125bcb84581b7f5988f0"},"e2cb26ed-25fb-5346-8e71-c103ad26afa8":{"article":"150 SWO","material_id":"2d848e0b-0e61-52d1-8e7d-53a7ea09d234","name":"ЛДСП BYSPAN 18мм Яблоня Локарно 150 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\150 SWO.jpg","sha256":"7f09c8874d5713636743386f76244eec41cb81b2a8546a02ecf4f718c3bf4e45"},"6ca51783-f395-5517-98c5-91a559c28984":{"article":"155 SWN","material_id":"89efdb30-5ef2-523b-980b-2a2d952cb31f","name":"ЛДСП BYSPAN 18мм Яблоня Мадейра 155 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\155 SWN.jpg","sha256":"1b32a8d1c4089e4903fee6f42c29e104e800b608f40616ae0edaa87816df43ee"},"3ed51f13-a2d3-5c0b-b655-0c0099394626":{"article":"170 SWO","material_id":"7137ec06-ef6e-52eb-966b-9bd88e0f67e0","name":"ЛДСП BYSPAN 18мм Венге 170 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\170 SWO.jpg","sha256":"ac0a4975259dad796cd3bc461d8396c808652ca7fe5bb3b1a27185db0a505ef9"},"2c01103e-d993-59b8-82bf-76fd74b44a2f":{"article":"174 SWO","material_id":"f24d492c-7981-550b-b407-1cd069e44614","name":"ЛДСП BYSPAN 18мм Венге 174 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\174 SWO.jpg","sha256":"7309a2020fda9689934f4c2a1b13642d73a6e63ebcea1f0156ea2591e2fcb13d"},"ed7007c7-f86a-504f-8564-fa9c86004041":{"article":"175 SWO","material_id":"4d1cd818-31ee-5278-b913-18fb5dc07841","name":"ЛДСП BYSPAN 18мм Венге 175 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\175 SWO.jpg","sha256":"5bd89c3fcc4f8571fa440d6bc77e807b6a49ffba4cc6b656c5b46ecd374b8e7d"},"6411b6b0-bd9d-5985-8f86-55d2f8a61d0a":{"article":"176 SWO","material_id":"473240a8-37d1-5a8f-9c24-ce6c746c668e","name":"ЛДСП BYSPAN 18мм Венге 176 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\176 SWO.jpg","sha256":"3ad9ebd475b7fc0e16b83044b52f63e59acf78a13b27bed4e1e20280ee29816f"},"81e660d0-03f0-5388-8d74-7a5afdb6f07d":{"article":"177 SWO","material_id":"e7f64a3e-1bfa-5da7-afb3-ddf6c4d9c4f8","name":"ЛДСП BYSPAN 18мм Венге 177 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\177 SWO.jpg","sha256":"cd68f73a24bf2b5a737185bc344921fabc50b9b09a69bba21507d1e12950bd68"},"5313ed69-6ffc-51be-862a-5cf611ef15a6":{"article":"202 SWO","material_id":"1d158947-3719-54e8-98e9-7bce9902f0e7","name":"ЛДСП BYSPAN 18мм Орех Донской 202 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\202 SWO.jpg","sha256":"b457c9f637a2fe13c7626b1b170faed61240d2a73e5a1b6c7b5f2ba803058d4e","expected_size_bytes":3490342},"1f6144df-8831-5f02-855f-f37ab6ccdb16":{"article":"204 SWN","material_id":"25e0108a-d3a2-59b9-906e-4bd4f2ab4194","name":"ЛДСП BYSPAN 18мм Орех Лион 204 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\204 SWN.jpg","sha256":"3571093c81c907cace6120af9748d12699a4837d1c69833a6f91b5a1db17f47d"},"af0b30cd-81fc-519e-81f2-a3d5284c53e7":{"article":"210 SWO","material_id":"b841d65b-7ef7-5eb8-8ab5-7bccb6e8b341","name":"ЛДСП BYSPAN 18мм Орех Шоколадный 210 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\210 SWO.jpg","sha256":"e05b0fc1b9ecdbb4cdc5c442e2e0e583236f848d3031f339da25b79b22636749"},"86c79580-e9e7-5908-b61b-c4d081c0f46c":{"article":"216 WML","material_id":"f02cc4a2-9d82-5f19-8825-5c5f73a5791b","name":"ЛДСП BYSPAN 18мм Орех Американский 216 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\216 WML.jpg","sha256":"8d3928cb7a4aea097bc8051c1c68b6e473bee3e43304fa2b58d738e5b03ee6aa"},"021e1e87-dda6-5b31-9939-8c58caf64104":{"article":"254 SWO","material_id":"16b2cf0d-03ce-5524-9e17-5b958d68cd49","name":"ЛДСП BYSPAN 18мм Ольха Горная 254 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\254 SWO.jpg","sha256":"c5f6953074eb13f04e8fb283407690ef0d1dd22909f2ccd0bf2dbdba9b4152d9"},"8d995bf5-8381-5121-a80c-5ecf03887c57":{"article":"255 SWO","material_id":"50097256-e1d7-5b85-a9ae-33a08efa1bcd","name":"ЛДСП BYSPAN 18мм Ольха Горная 255 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\255 SWO.jpg","sha256":"2432a0f214ed27a012390c7f7c3eb2a44823db4d7df07f701b3deab7e4d6b76e","expected_size_bytes":3291610},"7641bc16-1ced-5e58-93d5-cd35917bff50":{"article":"261 SWN","material_id":"250407c9-3318-54b8-8fa7-6d5ffbb4e7fd","name":"ЛДСП BYSPAN 18мм  Береза 261 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\261 SWN.jpg","sha256":"1778ca3a692d4b1f4b90d676754904b5ebab7df04e8fa899f2ca076cd64894a5"},"26ea903e-314c-5204-969e-85b68bb45265":{"article":"302 SWO","material_id":"9909426f-f5a4-5eb2-9aef-3e7df88e6690","name":"ЛДСП BYSPAN 18мм Дуб Атланта 302 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\302 SWO.jpg","sha256":"98c55f677ce9e11158b05cb5cccb341f90154dca371fd3b507ae45e3b40487df"},"03c08abc-2f4f-521b-a3c4-b270cdf4dbfa":{"article":"307 SWO","material_id":"9b0f475f-d57c-5f9e-b724-49ff0cf07ee8","name":"ЛДСП BYSPAN 18мм Дуб Белфорт 307 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\307 SWO.jpg","sha256":"4f11dbca9bc199da1ee3ccacfbc88796b3aa358cb7ec99d51151368312602174"},"7a0e10fb-cd09-56c9-b9e8-ada3dc6cee39":{"article":"315 SWO","material_id":"3d971e29-4b8c-5aa4-b9f6-66383c39a9d1","name":"ЛДСП BYSPAN 18мм Дуб молочный 315 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\Дуб молочный 315 SWO.jpg","sha256":"a625a52145934e4f4f885d265a8e93a2f9fdca927db890a41944c3724e0d7a11","expected_size_bytes":75977},"228c69d1-9a21-5571-b5ae-9806b76f10fd":{"article":"320 SWN","material_id":"8c582ef1-760f-5cb3-822b-e61090e03dc8","name":"ЛДСП BYSPAN 18мм Дуб Рустикальный 320 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\320 SWN.jpg","sha256":"af97791b6d0ba0da4b88d6927b78dfb9f157f991ad91f6ce9cb65bb502908371"},"669b1b0e-57e5-5378-b919-f12e9bdaee31":{"article":"322 SWN","material_id":"356759db-d38e-5a1a-afa1-7c5ed52530ab","name":"ЛДСП BYSPAN 18мм Дуб Сантана 322 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\322 SWN.jpg","sha256":"9df5351b3071a898026dfc37c9068e3242264edb7e6432bb91fd32c75fab625d"},"37698963-db51-5e28-9ff3-764204e10325":{"article":"325 SWO","material_id":"de8f6ee8-d9fa-573a-a505-ee3497352c59","name":"ЛДСП BYSPAN 18мм Дуб Сонома 325 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\325 SWO.jpg","sha256":"b3f99ed3c734cfd3f382de217765cbfdad66611bd7f33613089c955ebbf7803f"},"0138be63-edb6-52a6-806c-6115c6502a8e":{"article":"331 SWN","material_id":"1e94d642-5086-5a22-b5c8-64f3c96f3572","name":"ЛДСП BYSPAN 18мм Дуб Шамони 331 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\331 SWN.jpg","sha256":"610d79fe99faabfce35ff1ca27a818c6ddf9139f1559bf690e387a6729fa4257"},"13066a6d-9ca5-558c-9ea4-f24fb2cd58b1":{"article":"348 SWN","material_id":"f8c165e6-2e87-53b8-bd2d-07682d94125a","name":"ЛДСП BYSPAN 18мм Дуб Бонифаций 348 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\348 SWN.jpg","sha256":"ca595e10301d3e055317d5924efb00ba027e75f78817890d83aeb3f17c86c74a"},"fe0454fa-59fb-5749-be87-949830877407":{"article":"350 WML","material_id":"a0b6ae62-1569-57f6-a48e-a8645c164603","name":"ЛДСП BYSPAN 18мм Дуб Бордо 350 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\350 WML.png","sha256":"58caeac0034ade242e9366b31dfd706b72b8f06e99433fcccea83c30a937db2e"},"48351f6a-252e-54bf-a450-839b77f79c5e":{"article":"351 SWN","material_id":"0deb2dca-d20d-55fa-ba68-1f43b519b672","name":"ЛДСП BYSPAN 18мм Дуб Сонома 351 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\351 SWN.jpg","sha256":"90ff02db97935a6c4331979ca3e21fa39358f7a741f504b9ab267462e03e3f6e","expected_size_bytes":4680776},"56fc70a8-268b-5b96-8641-2de1158c805d":{"article":"354 SWO","material_id":"5063bde0-3918-528b-aeb4-d9fbaf886f00","name":"ЛДСП BYSPAN 18мм Дуб Марбург 354 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\354 SWO.jpg","sha256":"415b34655b6ebe6731d4daf919dad41dff7c6762f26d93b587204ffcfa59d65e"},"235365ef-bd98-5bcc-a546-3affd554cc01":{"article":"355 SWN","material_id":"f4418403-f49a-5a6c-adf9-bfa6e3847128","name":"ЛДСП BYSPAN 18мм Дуб Мадура 355 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\355 SWN.jpg","sha256":"0d4e3c40a931f5bddd8184792f7a39e60baddc70f17d98e76fcd6a0140e341b0"},"a8f7891d-93a8-5ed2-9933-58881acac5eb":{"article":"356 SWN","material_id":"b17dd5e4-c5b2-5431-ae77-207f4dc6ddf3","name":"ЛДСП BYSPAN 18мм  Дуб Мадура 356 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\356 SWN.jpg","sha256":"757347477887e874a9c0ba3b5b753de2b22f8398b3aff9269a4ee54883fc59eb"},"99736b7c-ef48-5780-90f5-d9e9ae736a29":{"article":"358 SWN","material_id":"c6561568-919c-57bb-b5d1-e9554b64bb7f","name":"ЛДСП BYSPAN 18мм Дуб Юкон 358 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\358 SWN.jpg","sha256":"9312cb0a03db75c37b3cebe21e5fd657c36b9fd2a6059ea433ffeb207a31e451"},"8b9948ce-c59e-5d37-b752-4651bd108a46":{"article":"359 WML","material_id":"647ae63e-5cd2-5c00-933a-943b42c65453","name":"ЛДСП BYSPAN 18мм  Дуб Ниагара 359 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\359 WML.jpg","sha256":"3eb09a08a7d9fdddb9f91bce5bf10be6e352dfac08090d7373ee5bd59b64943e","expected_size_bytes":3636478},"5415b381-3866-5111-8855-e69a584d1da2":{"article":"365 SWN","material_id":"91cbab80-b1aa-5dac-9386-3dfbb6ee7d0d","name":"ЛДСП BYSPAN 18мм  Дуб Каньон 365 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\365 SWN.jpg","sha256":"92f0e8bae79daec2b35e7584f8cba09d0d4f3aa79c10bc48e3a88f624eea3b00","expected_size_bytes":4058858},"36499cdb-fc06-52ee-b1e9-7496df272dc2":{"article":"366 WML","material_id":"d5469327-5fe9-50e3-bb08-a7accc31b794","name":"ЛДСП BYSPAN 18мм Дуб Нельсон 366 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\366 WML.png","sha256":"3add4975c51497392d60d812b45a28ce184b2c14085159cfd8068f0d1454094f","expected_size_bytes":2401598},"6e63232b-f365-5abc-b60b-5841b0a4ff94":{"article":"367 WML","material_id":"bf9a4ead-9a8a-5793-9eb0-718d9fa49cbf","name":"ЛДСП BYSPAN 18мм  Дуб Сонома 367 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\367 WML.png","sha256":"508110817892448cb5cc7fa6e304a94f07b7c04ed2f2f9515dd8fd4aeb3adb9c","expected_size_bytes":3375280},"d2d0277c-518f-5f40-9e6b-2a3fb9b48a09":{"article":"369 SWN","material_id":"d28a2f71-c889-5add-a761-3e8f9fcf19d8","name":"ЛДСП BYSPAN 18мм  Дуб Саттер 369 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\369 SWN.jpg","sha256":"cc277882b0e3315b5881a45a7290e9b3c2ead2e33e37d880697d31ff4211d464","expected_size_bytes":2346545},"a3d4491a-5abd-575a-aa53-d4958fe008ab":{"article":"370 SWN","material_id":"2934abc5-a36c-5019-9471-abb104b5d37a","name":"ЛДСП BYSPAN 18мм Дуб Веллингтон 370 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\370 SWN.jpg","sha256":"1535b885d34bc0151d2f723491a2f9d120668a0419c512ec05d03d4540a57b93","expected_size_bytes":2495639},"93f9013f-aeb5-5d73-bac3-2fc521c8a57b":{"article":"373 SWN","material_id":"08826abc-c622-50f9-b75f-b322d35152f9","name":"ЛДСП BYSPAN 18мм Дуб Анкона 373 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\Дуб Анкона 373 SWN.jpg","sha256":"bc76a7587af201ac2351dbf5b73226b65263da990471f91ac64f8cb766a5bf32","expected_size_bytes":135601},"c3055e67-c4f5-5e1b-8a54-810d9c394b17":{"article":"374 SWN","material_id":"9d50da0e-72ee-561a-a2a0-c6c5aa44a036","name":"ЛДСП BYSPAN 18мм Дуб Стирлинг 374 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\374 SWN.jpg","sha256":"fa2d42e5c1258946398be53c094faf0b5cb5c292341a7d8bd904e635b156b8b3"},"74b45b62-e8e7-54b6-9ddf-eb9b83653444":{"article":"375 WML","material_id":"93a8dddd-08f5-5622-bfe4-beaf3ebcf77d","name":"ЛДСП BYSPAN 18мм Дуб Монастырский 375 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\375 WML.jpg","sha256":"9a4c5fd2b982029e9ba703f7a0bab4a0f9af9cb7b0cb9b0a9d617fba7dd83d4a"},"8d9bc2cc-ee57-5117-b706-7663358f1971":{"article":"376 WML","material_id":"d53a7a0f-2f11-5af2-a165-00596829e203","name":"ЛДСП BYSPAN 18мм Дуб Вотан 376 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\376 WML.jpg","sha256":"4bee8fc831ca27665cfabb04e5af431b4a8724e645394a681dbf28f5787f5b4d"},"1b6a3222-ae9c-5c1e-bf72-f70bdbec3608":{"article":"376 WML (10мм)","material_id":"5b8ab463-8d9a-583a-a00c-44d7c4eb9678","name":"ЛДСП BYSPAN 10мм Дуб Вотан 376 WML","thickness":10,"length":2800,"width":2070,"relative_path":"Bayspan\\376 WML.jpg","sha256":"4bee8fc831ca27665cfabb04e5af431b4a8724e645394a681dbf28f5787f5b4d","expected_size_bytes":406199},"0b5908fd-1403-5618-8308-d8b2e13104e2":{"article":"377 WML","material_id":"85ed9f7b-9753-5449-8d7f-39d4668b71f1","name":"ЛДСП BYSPAN 18мм Дуб Нельсон Дуб Канзас 377 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\377 WML.jpg","sha256":"1a97aeccdbfcbe5d1b17c1075b592d71f38db3fd2b27e23acdbc2d5a9ee1e330","expected_size_bytes":3176633},"ba1c732c-9f94-5299-9a26-f9e25a37aa1a":{"article":"380 SWN","material_id":"8c2a429b-b00d-5149-a2f7-65b88708f685","name":"ЛДСП BYSPAN 18мм Дуб Бордо лайт 380 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\380 SWN.jpg","sha256":"4c850d6fae49c81642912a76ddda5f0844242079fb7dd762046a022974f71f27"},"64bc2687-31f8-5255-82ac-5ce3476b9ef1":{"article":"382 SWN","material_id":"c4520ded-2b99-5b6f-90f1-799675531067","name":"ЛДСП BYSPAN 18мм Дуб Торонто 382 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\382 SWN.jpg","sha256":"3840dbc32664b8f22c02f34aae6dbf154f0c0f298c33ca1663b65ed5361c2d7f","expected_size_bytes":18166731},"09a35d0d-361f-5676-a32b-5b6caaf2fc60":{"article":"383 SWN","material_id":"e3e757d4-f4ab-52d8-93bc-6cd874d9c0cc","name":"ЛДСП BYSPAN 18мм Дуб Версаль 383 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\383 SWN.jpg","sha256":"68108285faca08604ca19b1ae46c3d1fcdd35957e3ccaea2c8b6384c92f926ae","expected_size_bytes":16974191},"ee5edc9a-06b1-56ac-a14e-61538ed0d703":{"article":"384 SWN","material_id":"86a61201-4a76-5e51-8b84-0c9b9eaa41f2","name":"ЛДСП BYSPAN 18мм Дуб Монтерей 384 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\384 SWN.jpg","sha256":"c2c87ca1e504f3be339a87b91c948af15e57346cb9359bca8fc6ce791da7a69c"},"db0e4294-d1d5-5d51-82c8-6886cdc656ef":{"article":"385 WML","material_id":"d7e75d26-1045-5642-8dc5-fa8c7f6f0ce3","name":"ЛДСП BYSPAN 18мм Дуб Онтарио 385 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\385 WML.jpg","sha256":"c86564edf3ddee55246769884d534bbcbb9d635e968bc8097e3b9b641a202eaf"},"62769700-92ad-5dfa-affe-f4c9b64457f4":{"article":"386 SWN","material_id":"c328d164-00f1-5ab6-809d-5860a435e5dc","name":"ЛДСП BYSPAN 18мм Дуб Наварра 386 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\Дуб Наварра 386 SWN.jpg","sha256":"93ecf378883bca098e10dc8c21d38196327d33679761440e9ee0f0d30c1795c2","expected_size_bytes":899284},"40d8e98b-b884-50bb-9dcc-0d9856dd760a":{"article":"388 SWN","material_id":"13863b06-500d-5b5d-ad40-2ea08414a786","name":"ЛДСП BYSPAN 18мм Дуб Сан-Марино 388 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\Дуб Сан-Марино 388 SWN.jpg","sha256":"567c2de43d3136db3774972aa3cc6aac1a18b0d40097d3b4e388045e993c5554","expected_size_bytes":405308},"a5cf7f4b-4fcf-5ece-9728-464c3687ba34":{"article":"389 WML","material_id":"895a8af8-b0d4-570e-87d7-d73cfe7e69df","name":"ЛДСП BYSPAN 18мм Дуб Кантри Золотой 389 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\389 WML.jpg","sha256":"9eaf2f87191afb1e0c70c644d727c10ac2698ed816537b1e867985e6eb940893"},"6b2fec58-cfac-5d6d-9d36-96f01ba74983":{"article":"390 SWN","material_id":"cda002e4-d85d-5c10-b8ab-7fcff0ee9d00","name":"ЛДСП BYSPAN 18мм Дуб Прованс 390 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\390 SWN.jpg","sha256":"4d2c5c35fbc52a1ba389a7b6fbc9916e4c383909bf6082fbdd5e265e4d817d3c"},"4cfd4d5c-bdf1-53b5-8ef0-d7274aa438a2":{"article":"394 SWN","material_id":"a22d2875-9467-5dd0-8a92-b51b9bda38e5","name":"ЛДСП BYSPAN 18мм Дуб Нокс бронзовый 394 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\Дуб Нокс бронзовый 394 SWN.jpg","sha256":"73ffaa0c659afbfb5bd0b2e552e65d904b05ab45ca375701047b82fd091cfb9c","expected_size_bytes":256930},"66206f5e-0a6e-5c3b-9748-5d41a8246759":{"article":"395 WML","material_id":"8217fbd8-bf4a-538c-9aaa-73e50f506c6a","name":"ЛДСП BYSPAN 18мм Дуб Элисон светлый 395 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\395 WML.jpg","sha256":"ae70055570f1114eb7920a4998e6df85a350739aca90fe92607f80720735766e"},"dd8151b6-1765-539c-bd22-91013c772902":{"article":"396 WML","material_id":"7b5783d1-681c-5171-91db-c41e8240c9f3","name":"ЛДСП BYSPAN 18мм Дуб Элисон темный 396 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\396 WML.jpg","sha256":"79866f506cf8036e8ee4d4f056f74f4f0dbd67b2b1ec602a875281b92d795228"},"51483a7e-dfac-5f31-b066-1440c1038431":{"article":"402 SWO","material_id":"f2461354-2b8a-5d03-ad8d-1dfcf38bccef","name":"ЛДСП BYSPAN 18мм  Ноче Милано 402 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\402 SWO.jpg","sha256":"e7d3f0c40100a57322568b53111ffc0b7b09e18c803bce126fc663f3cf99afa0","expected_size_bytes":3757821},"55cc549d-323a-5c4d-aadd-c5e985491280":{"article":"408 SWO","material_id":"b16fd016-36d9-5a46-a910-fcb07a50948d","name":"ЛДСП BYSPAN 18мм Ноче Гуарнери 408 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\408 SWO.jpg","sha256":"1ee2074f9b4c527d4c941d832da8cf13383ad73df00d01c5f90a42cdf82c0553"},"67253173-ed36-5d3c-9ca3-68e679dd83ad":{"article":"412 SWO","material_id":"64aa6e3a-c5b3-531c-ad6c-56356accb241","name":"ЛДСП BYSPAN 18мм Ноче Экко 412 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\412 SWO.jpg","sha256":"f5fe31ef2bc04791091615fc015bdd7a7fdff00dc12e132ed896d9ce5d179924"},"53daf4b2-332e-5d27-becb-e681b3129387":{"article":"435 SWO","material_id":"efa29cd9-1c64-53fb-8e21-0a8820abc254","name":"ЛДСП BYSPAN 18мм Вишня Оксфорд 435 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\435 SWO.jpg","sha256":"f3e71ea228cf760f1f4f8bbc20bd31c1fcd4be0a118b4043f13945284a315a00"},"f1092fde-3787-5353-93cd-00a3bdd469f8":{"article":"454 SWO","material_id":"a600a9e5-6fc2-5975-aafe-06995970cb70","name":"ЛДСП BYSPAN 18мм Ясень Шимо 454 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\454 SWO.jpg","sha256":"4eb90fb7d0c4ce050b081f46fe8de1c2bac2460f4ba08d0193c243f9659edd29"},"ef9a8a36-a2da-578b-aa52-6f1f49d89622":{"article":"455 SWO","material_id":"847809b0-1f18-5f31-b653-c4f08cf5494c","name":"ЛДСП BYSPAN 18мм Ясень Шимо 455 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\455 SWO.jpg","sha256":"86f8daa5e0b777f7ec64f710a29b87a53df875e6c8c56efa75f5a183cc82ffef"},"b76a7326-b40c-5656-bfe1-f972bfc3abbf":{"article":"463 SWN","material_id":"98fdc039-20bf-5cc6-9e17-1f424a628376","name":"ЛДСП BYSPAN 18мм  Ясень Снежный 463 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\463 SWN.jpg","sha256":"e973f1839a23f45362b5ce075f29df0f3b858ab7d0fbf69b5992fe3f35b44ea7","expected_size_bytes":2697046},"457221b0-5102-517f-b0a6-34421f9ccafb":{"article":"464 SWO","material_id":"a7fa1bdb-2fc6-5e53-be84-f191d6fb8080","name":"ЛДСП BYSPAN 18мм  Ясень Коимбра 464 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\464 SWO.jpg","sha256":"de3b390ab36ae0cff20bf2e07e0768a47bb7dd6b02c21d1d537919c1ed7cbcd4","expected_size_bytes":2758572},"adf608d0-cd74-59b3-bb39-205335326db5":{"article":"466 SWN","material_id":"2caeea4c-097a-5095-9eea-3809ccc4d960","name":"ЛДСП BYSPAN 18мм Ясень Орландо 466 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\466 SWN.jpg","sha256":"b53b85c2322d9997829f4cb579818656444a53484f954cae75cab14b805b3ef3"},"f93b1518-6cb3-5f21-8c39-5dbf2534b826":{"article":"482 SWO","material_id":"8945710a-7efa-5db3-98f1-d96317cdeff6","name":"ЛДСП BYSPAN 18мм Клен Танзау 482 SWO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\482 SWO.jpg","sha256":"e6b78d1f04cbcac23d58eb0da0e6db9326d9f36e4e76059daee996a5955f0ce5"},"a961cfec-7d24-536a-b945-b69c63d1e2a5":{"article":"520 SWN","material_id":"aec2bbfb-5d0e-5af2-944d-dc6ded9b1f90","name":"ЛДСП BYSPAN 18мм  Сосна Карелия 520 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\520 SWN.jpg","sha256":"1be89e5bfc7ba81827b067347ab9b890da21d51cd20aba10d12b40d2ea30c794","expected_size_bytes":3919436},"0120d17e-02ca-5552-89ab-6077eabf9f98":{"article":"523 SWN","material_id":"7519f7e5-c135-5c4a-bfc7-5383370d7c47","name":"ЛДСП BYSPAN 18мм Сосна натуральная 523 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\523 SWN.jpg","sha256":"6dfe397cbef000e221823573749c08bf8aaabe0d3c60dacb9678cdc340bc8a2c","expected_size_bytes":2662882},"6dd18f73-a3f5-568e-a3b5-17bac7827d9c":{"article":"525 SWN","material_id":"a1559c4f-e17a-55fb-8898-d0e3f915e0d9","name":"ЛДСП BYSPAN 18мм Лиственница сибирская 525 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\525 SWN.jpg","sha256":"434c1e82a6babf46459ca21951ea4f8aa50601e83e7cf05b78f01246818777ba"},"7fd37ae6-012e-5ab0-b75d-956c6c5a2243":{"article":"529 SWN","material_id":"2cf745cc-8de3-5d07-8c92-6aabd9dd4f62","name":"ЛДСП BYSPAN 18мм Сосна Каньон 529 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\529 SWN.jpg","sha256":"2f4d0ad7946ac33a53ee5d436d278d051301913958e3deb17fa2d8d18fac597a","expected_size_bytes":34714448},"9063746d-6014-5d21-80f8-7cee3ea6cb98":{"article":"533 SWN","material_id":"7fe95430-2d27-5d76-b505-aaee16cc1625","name":"ЛДСП BYSPAN 18мм Сосна Винтаж 533 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\533 SWN.jpg","sha256":"689fee7796cd5834c415daf7fb0c655956c79f61738ce84af547bdd41c03f46e"},"c710b653-8eeb-50bd-9292-4cc2716a1a94":{"article":"535 SWN","material_id":"b614d658-cc9c-564e-9428-f5f3aeae1753","name":"ЛДСП BYSPAN 18мм Сосна Джексон 535 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\535 SWN.jpg","sha256":"e1e1160dd00e68a8147d715fb91ae9a423f89363d4acb85ddca84a84ee3ad87c"},"d70c0bc7-d46c-5b13-94f0-b41c4ccc4e5e":{"article":"540 WML","material_id":"ecb6065d-8c3b-515f-9b25-275c4d868f94","name":"ЛДСП BYSPAN 18мм Сосна Рандерс 540 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\540 WML.jpg","sha256":"d4f82d941ea0d657abced24e6028a92e9d4f057e532555a70d321836ecd4f18e"},"dc810be4-6088-5c32-ac98-163a37c05e15":{"article":"542 SWN","material_id":"820e8e61-361b-52c9-8cef-720b581c171c","name":"ЛДСП BYSPAN 18мм Сосна Касцина 542 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\542 SWN.jpg","sha256":"31382c789eb218ac5ebe0d47321d14f2e51f31c2aa43c0a5d8117a9fd331a0c2"},"c127d1bf-c0e9-5707-a5e3-20df96f02c16":{"article":"543 PO","material_id":"d4f69b37-fc33-5d0a-9c3a-334ef4582e19","name":"ЛДСП BYSPAN 18мм Сосна Рокпорт лайт 543 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\Сосна Рокпорт лайт 543 PO.jpg","sha256":"acfd234affc9026420896f6693f1a3456ba574927ed434e7168a7b8d2fe4f673","expected_size_bytes":39576},"eafa8e18-b92b-56a6-82b0-2c995e8b41b6":{"article":"546 WML","material_id":"e341f470-80db-5eff-926e-ac764e1f7896","name":"ЛДСП BYSPAN 18мм Ель Альпийская 546 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\Ель Альпийская 546 WML.jpg","sha256":"491a761c2b2760568f800289110883e16e188406b3df430f6d5297ae8d0b46bf","expected_size_bytes":58844},"6402a1b6-d0e1-50d1-aa5e-afbe4310ad80":{"article":"547 SWN","material_id":"cc08b01e-f0f9-5628-8f73-c9c538e32fe5","name":"ЛДСП BYSPAN 18мм Сосна Винтерберг 547 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\547 SWN.jpg","sha256":"81000fc2eb65ce560c68b070568e86ffe2667d2395c251bd9968eacab3e31132"},"309ce980-a811-58be-b42e-406717ab83b7":{"article":"573 WML","material_id":"810f32b8-2dff-5361-b916-8423d9781170","name":"ЛДСП BYSPAN 18мм Таксус 573 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\573 WML.jpg","sha256":"97d33cf868a88715ac1e31b4a5bd8136d6c859d965d4da311a996f2e42e74941"},"4df4ae5a-fe59-5a64-bef2-0ce3c11e08fa":{"article":"579 WML","material_id":"ce27bc20-1639-5996-8ce2-664111106d13","name":"ЛДСП BYSPAN 18мм Гикори Кингстон 579 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\579 WML.jpg","sha256":"01ca418dcb7c36a43392cb12012c48a57e4682a40ff85aeea4b008ee1dcc2f52"},"52f78584-fdcb-5bec-874f-28e7590c08e3":{"article":"580 SWN","material_id":"036cd036-72d5-5c18-9d54-196235466f6d","name":"ЛДСП BYSPAN 18мм Барнвуд темный 580 SWN","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\580 SWN.jpg","sha256":"75b9fd6e234c9adddb7fa0c32bcbbba95610fcbcfee5ce518843a9df7619382e"},"c15d1753-bdc3-53fa-8609-4b7ddaf401e5":{"article":"581 PO","material_id":"7492f7ab-2176-5c2d-9513-51e942c18bdc","name":"ЛДСП BYSPAN 18мм Ледяное дерево 581 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\581 PO.jpg","sha256":"ce6e27cdbb34804d3ccdbff4eb2b8a00f04a7cfc0880cfb8bec4400dc421483e"},"0514a89c-c2de-5a5b-9383-926b1a462f96":{"article":"585 PO","material_id":"b16394b3-f885-5a7a-b802-1c877da473f5","name":"ЛДСП BYSPAN 18мм Австралийское дерево 585 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\585 PO.jpg","sha256":"a9c629baeb6154455f169ed201b34a54ccfd20f9167b321a152f3d0942401f1b"},"a7d79588-afd1-546e-be96-9e5e920f5646":{"article":"612 PE","material_id":"392d4fcf-a6d7-5f76-b3ec-34dfc3005e25","name":"ЛДСП BYSPAN 18мм Серый 612 PE","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\612 PE.jpg","sha256":"21cc77e46a7a11db900018fa89fc101d6492edde3d21e562c110a0c71b13496a"},"1f064ff4-4b40-5af6-8d6e-3fa92083c6b0":{"article":"612 PE (16)","material_id":"4239cd74-7c37-51c2-aba2-4353a87431f4","name":"ЛДСП BYSPAN 16мм Серый 612 PE","thickness":16,"length":2800,"width":2070,"relative_path":"Bayspan\\612 PE.jpg","sha256":"21cc77e46a7a11db900018fa89fc101d6492edde3d21e562c110a0c71b13496a","expected_size_bytes":227335},"b8620481-213b-5347-9a3b-d2ddd7416630":{"article":"625PE","material_id":"c31df582-8fe0-53b4-9d80-f52110f1b3d0","name":"ЛДСП BYSPAN 18мм Крем 625 PE","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\625 PE.jpg","sha256":"cf7287e2e3f8a28347b030234736479fdd308bd1725ea8dac0956deb719b8a15","expected_size_bytes":205066},"423a99d7-57d1-5eec-8827-d2652eedee43":{"article":"626 PO","material_id":"6e0ad34c-6387-5f3f-8cce-f64554633e65","name":"ЛДСП BYSPAN 18мм  Крем 626 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\626 PO.jpg","sha256":"cb7ee4c6fb17c654e717ab3a1a1ada504f70771175af2bd6927b0a695f631968"},"a3b0717f-9f15-5f5e-8bd2-a3f6bc80b9ef":{"article":"632 PE","material_id":"48199f87-dd84-51ec-a778-4852c8f853a4","name":"ЛДСП BYSPAN 18мм Vanilla 632 PE","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\632 PE.jpg","sha256":"95440394b71a39906fde86479a73bf430ce26625db61591653c0c5dfb8b5c76f"},"1373283c-d749-5443-beb9-92b0cea95940":{"article":"641 РО","material_id":"da8c703b-1ab0-5459-bc9a-fded0c1fefa7","name":"ЛДСП BYSPAN 18мм  Кашемир Светлый 641 РО","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\641РО.png","sha256":"50e847d33feb1a7ec00ab77bd1158ebf1e1e4d58c50a5419639efcc60cdb7a4d","expected_size_bytes":92939},"667be566-f7f2-5e29-923b-4ea11d71c24c":{"article":"652 PE","material_id":"6888572a-fd18-5dcf-80bb-1fca796c9eea","name":"ЛДСП BYSPAN 18мм  Синий 652 PE","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\652 PE.jpg","sha256":"06c9a1e4ccfa44a6f500575d2b5661b1a1e87f3ccbe511ec245362adbd5b0a06"},"0c2734c8-fde6-51b0-ad6a-ff9cb64add2d":{"article":"660 PO","material_id":"4f0ccc62-cf0c-52d9-a06d-8c39be573f0f","name":"ЛДСП BYSPAN 18мм  Черный 660 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\660 PO.jpg","sha256":"60c1c95207db609cf7c775b8661990ab38c1f308e5e4f57f64b134513f489370"},"05f139e0-66d4-5e1d-950b-8692f3b45621":{"article":"662 PO","material_id":"ba754b5a-22fa-5704-8c7c-f98e370de659","name":"ЛДСП BYSPAN 18мм Темно-Коричневый 662 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\662 PO.jpg","sha256":"aec8ff1e98e64f14cf5e7429f1762413b0d2080ddd40055ff32476b1c3f5d709"},"15ba56eb-1a98-52e5-8e85-ac06f0090aa3":{"article":"663 PO","material_id":"a0661437-0be7-5326-9848-32ce1e99fe1b","name":"ЛДСП BYSPAN 18мм Вольфрам 663 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\663 PO.jpg","sha256":"b4a8b736129b638a9714d27f0c26effda066441d9f7e54cae0c0c95e0e0da887"},"ab2c442f-d740-5f92-a257-71c2674a0674":{"article":"664 PO","material_id":"9bc90eef-350e-537a-9d4f-58512afec5e9","name":"ЛДСП BYSPAN 18мм Голубой 664 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\664 PO.jpg","sha256":"5828fdb4601d983c018d91f9a30220f8ae981dc5111038425c48116a5d46e91a"},"7f1f102f-5520-50e6-88e0-686b3bbb36a0":{"article":"665 PO","material_id":"a7bb3b09-9c25-5cfe-ab30-bff3c153a435","name":"ЛДСП BYSPAN 18мм Графит 665 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\665 PO.jpg","sha256":"666eb6645884c4664bd1898bb8087243fd504f69c63a1fece7f247f871218a8a"},"a6f49df3-f9de-57d6-a29b-9d5d8ac1c4e5":{"article":"666 PO","material_id":"c1e86ed1-4d17-54fa-ad1e-29162e8f0fe7","name":"ЛДСП BYSPAN 18мм Салатный 666 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\666 PO.jpg","sha256":"da5303e3ff6d4c696c3611fb30e2a991410bab5395a2e7bbe6c63cea83fe8d0a"},"6b31a53a-7cb1-598e-a868-4bbb24d49c85":{"article":"669 PO","material_id":"3a8ccdee-8f9e-543f-abb2-c7f26e1f7c1b","name":"ЛДСП BYSPAN 18мм Цитрус 669 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\669 PO.jpg","sha256":"2810229831e716511fcad0120bd07d5f2e5b5b5e4fa9e5bce82b1bc188ad6eed"},"dea7a93a-8590-585e-b810-0b23a50c261d":{"article":"671 PO","material_id":"95c9f68d-797f-5cb3-bcef-e5a442d5f7be","name":"ЛДСП BYSPAN 18мм Морская волна 671 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\671 PO.jpg","sha256":"785834912cbce9e8fbb768645d5a9b9124a581432d71a6c7a997841342120738"},"6a1aa122-b2df-5cab-bf0e-b72705cbe4b1":{"article":"672 PO","material_id":"7c1fa59f-4e89-5980-8ca2-89af0ffa91b8","name":"ЛДСП BYSPAN 18мм  Розовый кварц 672 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\672 PO.jpg","sha256":"f1fffe83452616d9575273e91b12bcac1f7f068115b01487484204889beaff4b"},"bd6af193-ecd2-5130-a3f2-acb23afddbf2":{"article":"680 PO","material_id":"05d120a3-2072-5141-bc72-bff60d598b8d","name":"ЛДСП BYSPAN 18мм Античная Латунь 680 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\680 PO.jpg","sha256":"8af1a23d0ad93f49e6ebb722733bdcc25538623683538382572a4a66b14086e4"},"e0ba5344-cfc1-5654-9b0f-8b7dfcf748f5":{"article":"681 PO","material_id":"c2217938-3827-5932-b17c-d84bbc832422","name":"ЛДСП BYSPAN 18мм Ночное небо 681 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\681 PO.jpg","sha256":"fa2458d348cbb47e1d7c9116ebece6c49ff00e5c62f746c83cb18275924fec38"},"496d9c78-c490-5d57-a171-573561c72465":{"article":"682 PO","material_id":"e1d2b61b-1366-5f12-866d-66ce4d02d73e","name":"ЛДСП BYSPAN 18мм Зеленный самшит 682 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\682 PO.jpg","sha256":"7880deee2cf12ae7c322e8f6740952e9d71319b1ae8c9defd8477edb021eb174"},"540f3654-4dda-5210-89c7-82b92e4fd017":{"article":"683 PO","material_id":"9f2561df-7c0f-59ee-a3e8-facb132f087a","name":"ЛДСП BYSPAN 18мм Базальт 683 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\683 PO.jpg","sha256":"57a4f8530b740664aa7506ecdbbac2234dad492c899c922bdb03f0665405242a"},"1acac452-95e8-53fa-82dd-640c4834b296":{"article":"687 PO","material_id":"d114af3e-c6a9-5644-a99c-a00fdeb69967","name":"ЛДСП BYSPAN 18мм Кобальт 687 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\687 PO.jpg","sha256":"8ed8c9bbf1421303c8cfb490cf12c5d735f4118200561173759e3166206b7543"},"77e38d3b-4811-5950-bac1-e3b047d39972":{"article":"704 WML","material_id":"950a9f14-72bb-5e13-88a7-e8e57ba24077","name":"ЛДСП BYSPAN 18мм Дуб Гринвич темный 704 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\704 WML.jpg","sha256":"19f448489efb533ff16c52681c2959b11fa2dba9bc487af6b9182614034caa73"},"fc04e0af-39ff-5545-a95f-9714a557397c":{"article":"705 WML","material_id":"499f93ea-c289-555a-a672-0358fec2b550","name":"ЛДСП BYSPAN 18мм Дуб Гринвич 705 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\705 WML.jpg","sha256":"3698c1965d3050b95f07ae775b09f372f4c017edf93bb3fe98af62bc4717fd74"},"b584b990-f8b0-5cb6-b27a-df807ab0124d":{"article":"801 PE","material_id":"855cfc80-0a57-594e-8e91-b90fc95efd94","name":"ЛДСП BYSPAN 18мм  Платина 801 PE","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\801 PE.jpg","sha256":"92b62460dd177c81b4e99ef65b364241c47c702dda35d3e8b88f5c2eda8e902c"},"de408b27-27a9-5f3d-af9b-edd958b83b42":{"article":"802 PE","material_id":"e2a9f1c8-7de7-5327-bcef-9c6f49139c99","name":"ЛДСП BYSPAN 18мм Серебро 802 PE","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\802 PE.jpg","sha256":"21a3f251c624f2e2b9a68650be94177faf5f26f0676f8cd0efac4a07dd3ddd45"},"98d82e7f-5c94-59bc-b90f-14b8d9418a76":{"article":"806 PO","material_id":"eb1d77d9-bc8f-5162-aadb-d2bc627c94ef","name":"ЛДСП BYSPAN 18мм  Капучино 806 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\806 PO.jpg","sha256":"fa1acdc0009bba0c80b9a77db23d7c22b741e9b0f1471b8c3a571b781aac5ac1"},"946cbcc3-efc1-5d04-90da-1a84d9890a64":{"article":"808 PO","material_id":"f070c589-6cf8-5efc-bdd0-c58bdc1d0200","name":"ЛДСП BYSPAN 18мм Металл Бруклин 808 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\808 PO.jpg","sha256":"687f12a91f54fda27d6fd8f9410978a0fdef5f8a64cfb3f6b6936fe73beba585"},"ceb76fd3-9198-543e-a24a-4ebbdabe66c4":{"article":"810 PO","material_id":"3793cf6e-5e1f-5938-b3af-f4fe804f11ee","name":"ЛДСП BYSPAN 18мм  Персидский жемчуг 810 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\810 PO.jpg","sha256":"04272b23c9b008e2caae33ec2f9c0029488e33186434ca226e7d8ac7e558f4b6"},"16e482c8-9f3e-5ca3-8412-33017092aaa2":{"article":"816 PO","material_id":"72bd631b-006a-575b-b128-b7bae24e09c1","name":"ЛДСП BYSPAN 18мм Бетон 816 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\816 TM.jpg","expected_size_bytes":5869384,"provenance":"user_confirmed_20261011","sha256":"524586b58970dd720f423b8273ac7fd4d985facd18c5bbed5eece9aa72f09b89"},"d231709f-0bbf-54c2-8df7-dd087acfdfea":{"article":"816 TM","material_id":"f9c7bf3b-c738-5b9c-b2aa-b9704f1f10e8","name":"ЛДСП BYSPAN 18мм Бетон 816 TM","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\816 TM.jpg","expected_size_bytes":5869384,"provenance":"user_confirmed_20261011","sha256":"524586b58970dd720f423b8273ac7fd4d985facd18c5bbed5eece9aa72f09b89"},"afe12c87-4a51-53c2-99eb-5a7369cbacbe":{"article":"817 TM","material_id":"4a725569-8a4f-589c-803f-4f61904dbe4a","name":"ЛДСП BYSPAN 18мм Оникс 817 TM","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\817 TM.jpg","sha256":"8e0ab683e52e97c4dbbc610e132e21d403bf6a276fd1dad3095391e87af41bce"},"8cbf04f3-c50a-55c7-9a93-1321b8226dce":{"article":"818 PO","material_id":"1fae7db6-a14b-50b7-8abb-f069c81ac878","name":"ЛДСП BYSPAN 18мм Бетон лайт 818 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\818 PO.jpg","sha256":"3b2c81737e228f586c09b6e19e04143c1368d70ffd7700972c7c7d46375b21fb"},"c117b5e4-2fb6-5141-864e-7b7777a2dfbb":{"article":"819 PO","material_id":"68c14d88-7978-58aa-9c46-a3d450ede13c","name":"ЛДСП BYSPAN 18мм Бетон Портленд 819 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\Бетон Портленд 819 PO.jpg","sha256":"66edc6375f8d6dec0a40faa7abd64a7e8a7237fcc6d7b6314273d1c5a9f281cf","expected_size_bytes":3328985},"e9b71ba3-5054-5c31-a198-273cc59ee068":{"article":"851 PO","material_id":"b5a57e16-59c6-55fa-a91d-dbcf66cf9c2a","name":"ЛДСП BYSPAN 18мм Мрамор Каррара HD 851 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\851 PO.jpg","sha256":"67838bbf3468449799e5b9618132b603a03d5f46984c88f147282e033175dbf3"},"0beddd10-9198-5b52-a58c-49fe014bf207":{"article":"854 PO","material_id":"e99b462e-2a9d-5ffd-9e8c-0fdc4822f076","name":"ЛДСП BYSPAN 18мм Мрамор Нера Маркина  854 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\Мрамор Нера Маркина  854 PO.jpg","sha256":"55fb78a2bca803b7e652350ea39943b248c89e3b4c115ad01264a4de0ecce8c1","expected_size_bytes":137220},"33c544a8-a3ed-5418-a2bb-c66413728b2d":{"article":"860 PO","material_id":"22902b1e-a22c-5b29-b92c-e22aea4c4e71","name":"ЛДСП BYSPAN 18мм Бетон Спаркс лайт 860 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\860 PO.jpg","sha256":"b84757355264cd8cde436f037bd9d91d7df82f68e9ed675dc386466ff4517d03"},"ec80b993-dda0-5acb-9aed-99b8e6559808":{"article":"870 PO","material_id":"0d0c81ed-0094-5bb0-a6ad-458ac8c8478a","name":"ЛДСП BYSPAN 18мм Призма 870 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\870 PO.jpg","sha256":"6b688e537e59f0aeeca4bc9ecf7aa1d471d9ed53f05b53a0cb137f537db0ab18"},"f8f4243a-8895-5281-aebf-1b0396ca1512":{"article":"871 PO","material_id":"3b73a1af-dbd8-52f0-a20d-a3783c766b61","name":"ЛДСП BYSPAN 18мм  Энигма 871 PO","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\Энигма 871 PO.jpg","sha256":"bd06274674296ddc19d81ed6154a67f714cd4591da4367029e0b4b954c6762f6","expected_size_bytes":446011},"0e382361-92c8-58da-8d19-68e6c2a831d9":{"article":"D.401","material_id":"e0a43c30-80e1-5755-b20c-c003f1c38d11","name":"ЛДСП DEKTA BYSPAN 18 мм  Дуб Королевский снежный D.401","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.401.jpg","sha256":"a1080e43c03d7e9f867fdd7900097952403392e5232d3ca21b520dc267577849"},"fb53d95c-3d25-5c1b-ae83-5f88aa1d7807":{"article":"D.404","material_id":"ee42e397-b9b1-5e5e-9db1-2296dbf4596f","name":"ЛДСП DEKTA BYSPAN 18 мм  Дуб Альбион D.404","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.404.jpg","sha256":"6864e965a1e34e81780ef7f1827032f09cf4a751818e3186ad80be4ba2a6d128"},"6c6279ca-1718-579c-bd01-02e55c7df8dc":{"article":"D.405","material_id":"6a6eaa56-4777-57e2-a30e-54ffa335f67c","name":"ЛДСП DEKTA BYSPAN 18 мм   Дуб Честер беленый D.405","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.405.jpg","sha256":"8925eeb5f01ac2856fcc922b54d124bbf998ee0a9e5243da5d6dcb6f276ee0b5"},"c87a671b-ef49-5d04-8dc6-db067bd7d077":{"article":"D.406","material_id":"a82b502d-c8fa-587b-9262-f8517aa2d9b0","name":"ЛДСП DEKTA BYSPAN 18 мм   Дуб Честер песочный D.406","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.406.jpg","sha256":"7865b611b6ca7545772d4834c1bd19b16788fbe6240dd03f17033454d59b71e6"},"c470ec3a-67c5-5536-a27e-ccf0a5996629":{"article":"D.407","material_id":"c9237090-a68c-518b-9a04-103662ba6ee8","name":"ЛДСП DEKTA BYSPAN 18 мм    Дуб Честер натуральный D.407","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.407.jpg","sha256":"8c03cc9b6742a0af8b83077be99a5fc03bbb8861a9036ff34424b59e032b4abb"},"1aac641e-a77c-54c7-a9d9-ccd6caddae46":{"article":"D.408","material_id":"ca35d1cd-e4d9-567f-8564-d759ba64dc33","name":"ЛДСП DEKTA BYSPAN 18 мм   Дуб Честер кофейный D.408","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.408.jpg","sha256":"bb2ada4c8fb43f16ae2372bb94e5b73ef9e605be03fd62bd600d623c93f95f1e"},"dce93df9-7751-598d-94b5-aa2b34c814f4":{"article":"D.409","material_id":"99094b0f-0868-5938-bf9e-fed904d4f6cb","name":"ЛДСП DEKTA BYSPAN 18 мм   Дуб Монако платиновый D.409","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.409.jpg","sha256":"8792b6a642b16e5f8808421555776953d8c2381c2c25ce1594773778e7637313"},"c80ca74b-415a-5ac7-aa64-2d14de0e222a":{"article":"D.410","material_id":"da9834b8-c573-5104-8143-685dd23ed1ec","name":"ЛДСП DEKTA BYSPAN 18 мм  Дуб Монако золотой  D.410","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.410.jpg","sha256":"47dc294be3016d48323c39a49315e7f0b3f3ea028fd84c495f79cc8614e68f3f"},"637dd7ff-ee2e-56b7-bfd6-c500abf55c03":{"article":"D.414","material_id":"4c88e478-11b0-5f5f-ba1d-881a63ef8f76","name":"ЛДСП DEKTA BYSPAN 18 мм   Дуб Брисбен натуральный D.414","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.414.jpg","sha256":"ebc5c178824261caf1f9291699d1f3064b257900d3025e452f596ad537a621b7"},"561bee9f-e8ac-5fb9-bf80-e783fa938031":{"article":"D.500","material_id":"dd5590a1-4cd5-5875-b553-b2fce485ec97","name":"ЛДСП DEKTA BYSPAN 18 мм  Орех Солето D.500","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.500.jpg","sha256":"6377a42accb195db64e0372c98c8584925856a6571b087d01519cddf392054e4"},"99a7d5ee-4168-5652-839e-d310f5149a3a":{"article":"D.501","material_id":"aab16389-bbef-5d0b-b31e-2d8f5740d9da","name":"ЛДСП DEKTA BYSPAN 18 мм  Орех Сарагоса D.501","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.501.jpg","sha256":"18abbbb8f7c68959f336a4d61cf634a1d68bd9087deca6c8f75210530850d01b"},"11609428-dd7f-5965-8ecf-01118732a719":{"article":"D.600","material_id":"9622461c-8b11-5044-b9f0-8335b4576e16","name":"ЛДСП DEKTA BYSPAN 18 мм   Кария Арктик D.600","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.600.jpg","sha256":"0823781cb86845bdd4147c307acf94b13015b8cc82202002ef19d78b7f823a0c"},"af5f4ec1-7328-51e2-93a1-36a99d0b431a":{"article":"D.601","material_id":"325baaf1-47b2-5ff5-bfb1-f33057aa4566","name":"ЛДСП DEKTA BYSPAN 18 мм  Гикори Прадо светлый D.601","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.601.jpg","sha256":"247347fcf2e33336a5b99b9a9ed2442001dbc83e5a20fa91f7542a9d564ec89f"},"29db5217-51a4-5c93-9fc0-fd530d33c4f8":{"article":"D.602","material_id":"1e702cd5-1f96-5fe8-b68d-37769f35f040","name":"ЛДСП DEKTA BYSPAN 18 мм  Гикори Прадо бежевый D.602","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.602.jpg","sha256":"920038d03a478af382836d3256d6f46a4bea2018ca1c2ec20162108f6ca9231e"},"11c92d7f-6934-5a25-96ac-8ed4383edaa9":{"article":"D.603","material_id":"af383735-464d-5810-95c6-67a05d151b75","name":"ЛДСП DEKTA BYSPAN 18 мм  Гикори Прадо натуральный D.603","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.603.jpg","sha256":"2d131e90e7d23d1aed307e468552c1884b473477dee5a694db839124d6f9c7fa"},"22caaec3-de42-5ad9-b49f-d0c2d31e338e":{"article":"D.604","material_id":"6efbf6cd-24ef-5c4d-89f7-d2e847380264","name":"ЛДСП DEKTA BYSPAN 18 мм   Гикори Прадо темный D.604","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.604.jpg","sha256":"7cf6984cbf5cf3688bb83dfe94188d791ddb12cc73008309d2245280bfc2b8fc"},"fccd800f-8742-5084-9649-76ad71136be8":{"article":"D.712","material_id":"a32562d3-f416-5c55-991c-49d39b0e5312","name":"ЛДСП DEKTA BYSPAN 18 мм  Серый шёлк D.712","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.712.jpg","sha256":"587f4ec20ce8a823367c735d78f867579bbe4b9db168369345f2018a4a58dd1e"},"04483f76-0b34-5628-abe2-c74411818459":{"article":"D.732","material_id":"9d710232-a8d2-551e-9180-a18fee92d271","name":"ЛДСП DEKTA BYSPAN 18 мм  Миланский кашемир D.732","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.732.jpg","sha256":"c469d3a67a53be42f8dbf2fcb0e072b36133caf37e06927f762b1e8f5cffede2"},"7c01717f-aae6-5f6c-824f-f0723227d160":{"article":"D.900","material_id":"9e3138b4-2f81-5e19-b053-8dd0e718af7a","name":"ЛДСП DEKTA BYSPAN 18 мм   Мрамор Неро Гриджио D.900","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.900.jpg","sha256":"3a88b58a9de7014cf7ab525d8b02f5515ea1ccc42bdda30749d3487400956107"},"9e41c329-9679-5113-b123-2011f63fdc42":{"article":"D.901","material_id":"a0c815b9-5123-518b-abe3-8aeed325e9ba","name":"ЛДСП DEKTA BYSPAN 18 мм  Камень Атабаска D.901","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.901.jpg","sha256":"a17f9ef160c97e56a1f69137f95ad7b00f52a9a6b0463c7c3e1d927f85efb998"},"129c284a-d480-57a4-b9f6-81e81221e0b7":{"article":"D.903","material_id":"bce69f8b-f3f4-5faf-8aef-15a1614f97b1","name":"ЛДСП DEKTA BYSPAN 18 мм  Сланец Альтамира светлый D.903","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.903.jpg","sha256":"a16a9c5f544f606d5b6ab24ab60239ac5699818e2b0ebcac00c2fc451cb62f16"},"2f362e00-cd53-512c-a8f8-28e84722ab08":{"article":"D.904","material_id":"4e9b82f8-5c4b-5c9a-b29c-f5ee4908c162","name":"ЛДСП DEKTA BYSPAN 18 мм   Сланец Альтамира темный D.904","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.904.jpg","sha256":"78c5f70763e488f55c90d42383ea485e4973d8b17b63796e62c37202f53358ab"},"6ea9b32e-ce13-5a59-bcac-62019c4c2f91":{"article":"D.905","material_id":"bd99ca4a-2b0c-58aa-8b33-0c4bac7193f5","name":"ЛДСП DEKTA BYSPAN 18 мм  Камень Тоскана светлый D.905","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.905.jpg","sha256":"0a8f2baec484c0be0fcf6375faa9bec0c05f0bc6e090c5300bf8568bda4998b3"},"312d831b-b9e9-5faf-b5fe-9d8fa3e3dbcc":{"article":"D.906","material_id":"5793718c-0043-583b-a12f-bc36a9e8e354","name":"ЛДСП DEKTA BYSPAN 18 мм Камень Тоскана темный D.906","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.906.jpg","sha256":"3501e31f814cd78a2fb07d4b8e94b267fefe38077ddc5588daf001a0f5f07295"},"575011c9-883f-56d6-b200-c6fb5657f5ba":{"article":"D.907","material_id":"07051cd3-3a27-5ee7-ac93-a9eaaae45781","name":"ЛДСП DEKTA BYSPAN 18 мм  Камень Айдахо песочный D.907","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.907.jpg","sha256":"797fa2ef90eab5aed18e01eecbef52048dd7ad1211211d52cdab49a18cfa8ecb"},"846e82dd-e632-5c9a-a2ed-cb6b34b43f2f":{"article":"D.908","material_id":"51162655-2244-50e7-9fe5-883bc8cdf4f4","name":"ЛДСП DEKTA BYSPAN 18 мм  Камень Айдахо морской D.908","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.908.jpg","sha256":"7cc7ec4cfa007b93b95b5598b9a658798a4f821ebd9d26b1c11aed53988c5b00"},"789945e5-2307-5db0-a8f8-49a95e98e305":{"article":"D.971","material_id":"b652c8a7-cc29-5ed8-9ffc-d25bea1c58b3","name":"ЛДСП DEKTA BYSPAN 18 мм   Итальянский Флотар молочный D.971","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.971.jpg","sha256":"96880ab58e4b44ab8881cac0a7cdc933aee9f39946dd563563613d7b62121b01"},"82e1d1ae-69d8-5a82-b41c-bf07db642566":{"article":"D.972","material_id":"203d6942-e2a2-5fc7-8e1d-4a883a140b0d","name":"ЛДСП DEKTA BYSPAN 18 мм  Итальянский Флотар латте D.972","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.972.jpg","sha256":"3262bb7809a89ac16aefc30dcf486dda54beb285a2c8bda84d96efce198fc8db"},"9c2af985-016d-5593-a65f-e0377a970151":{"article":"D.973","material_id":"54c345a6-315c-5249-b33d-ea217f663a64","name":"ЛДСП DEKTA BYSPAN 18 мм   Итальянский Флотар коньячный D.973","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.973.jpg","sha256":"eb769e622146bc26f900d2887d9130047288c9b6a165b88b6fcb33f602423e30"},"5c52c2fb-eeae-5641-b4b0-7a8793b1ebbc":{"article":"D.981","material_id":"ac87bf43-c2b2-5e94-8a84-86cd46c6ce67","name":"ЛДСП DEKTA BYSPAN 18 мм  Ирландский Твид каолин D.981","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.981.jpg","sha256":"064d03ba9a35a0ffa3000d6fa25f67a3bb9e188779d537d357b69f758d3bcea8"},"27290618-57af-5d9a-9f7e-1417e4fea1b2":{"article":"D.982","material_id":"44a42f06-4717-5b1c-8c2e-4e76f48a2f74","name":"ЛДСП DEKTA BYSPAN 18 мм  Ирландский Твид меланж D.982","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.982.jpg","sha256":"29c3de86fbd5f1935f6c21c5c6a7582fe4d59126cd57dd1dde08f0b3880ace5c"},"21e69b76-2161-5f35-88d7-e4f6c4d66f03":{"article":"D.983","material_id":"8b491ae2-9e79-5401-8ff2-d52a94cabf92","name":"ЛДСП DEKTA BYSPAN 18 мм   Ирландский Твид деним D.983","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.983.jpg","sha256":"064d03ba9a35a0ffa3000d6fa25f67a3bb9e188779d537d357b69f758d3bcea8"},"08ee625e-c035-5fce-b89d-eb5b6cfe3cf7":{"article":"D.984","material_id":"248a00cf-0041-52c3-9cad-a2896a5779d1","name":"ЛДСП DEKTA BYSPAN 18 мм  Ирландский Твид мокко D.984","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.984.jpg","sha256":"73f095e213a822f8423dc76aac5c36ad5385ad2dc4868e62fff400694489bcab"},"1c736644-0d3b-56a7-ae32-607d423c58dd":{"article":"D.S107","material_id":"36d8c095-2725-50dc-9ae6-f47746cbb92b","name":"ЛДСП TSS DEKTA BYSPAN 18 мм Орех Лоренсо элегант D.S107","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\D.S107.jpg","sha256":"24fd1e23c3be38f11526cfe26494a736dbf39f4e1cb3ed99eee4dae9f3524d48"},"2d552f4e-632b-5ce4-ad57-021a7890f658":{"article":"Бодега 101","material_id":"2d44c217-e80b-5307-88a9-e947a27f5adf","name":"ЛДСП BYSPAN 18мм Бодега 101","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\Бодега 101.jpg","sha256":"dc40191e8412423ec4cf84f5143610ffd6ebb37452ddb5f4742ec8aac2daf4ae"},"25b3d840-eac9-5a75-97a9-8eb4948ed00f":{"article":"AF416 ST10","material_id":"b7bb901c-a1c4-513d-898e-62092b715254","name":"ЛДСП EGGER 18мм Текстиль бежевый AF416 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\AF416 ST10.jpg","sha256":"9e21d65030546203e72b16385903db6ff6d34c11f1c520b44f32c35af52ba57f"},"6ce29bef-b951-5bb4-8b19-1600e0fd4acb":{"article":"AU115 ST9","material_id":"d676124d-5539-5054-a2fc-221b80526122","name":"ЛДСП EGGER 18мм Карат бежевый  AU115 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\AU115 ST9.jpg","sha256":"1436f100c345766eacafc0d6209929f29ee273e072db66acdc9bbc4eda279453"},"f6895685-a998-52ad-87b1-2ec8bf6d637d":{"article":"AU163 ST9","material_id":"29a50d1f-7828-5651-9311-d397e28d99c5","name":"ЛДСП EGGER 18мм Карри жёлтый  AU163 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\AU163 ST9.jpg","sha256":"67847278e44b003666578de5f1937839e6204da4dece82ce56d344fdbd5f00cf"},"302805f9-11a0-562a-8124-1c8ee2880cc0":{"article":"AU335 ST9","material_id":"3f458e1b-77ff-53a0-be28-b4291a084e74","name":"ЛДСП EGGER 18мм Красно-коричневый  AU335 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\AU335 ST9.jpg","sha256":"6098acf54387582c90fceea84585d840fac783740af246c80aeaf1390d1e5011"},"27d4b0c6-1bb0-5196-8496-c67abb9fa5c0":{"article":"AU350 ST9","material_id":"764834dd-5ab3-542e-a62e-bfa92e6d3407","name":"ЛДСП EGGER 18мм Сиена оранж  AU350 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\AU350 ST9.jpg","sha256":"872f1936860870d42501b2702247add6a3ced61cd8addc26cde81e1eed45727b"},"24acb2ea-ab28-5b82-88b9-f8af4dfa179a":{"article":"AU502 ST9","material_id":"c753b887-b2d8-54ce-8715-f18909f9f556","name":"ЛДСП EGGER 18мм Синий дымчатый  AU502 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\AU502 ST9.jpg","sha256":"2b159bdd5edfb0e1252f723061943180c5c81e8399b2edb3ed6b6fba59d321ec"},"88ce92f3-a37b-5e3e-8ead-61f68e15a76b":{"article":"AU540 ST9","material_id":"f90fc41b-cc81-57b4-a435-25199918c3f8","name":"ЛДСП EGGER 18мм Деним голубой  AU540 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\AU540 ST9.jpg","sha256":"f74c27ac97f4912174b875dfa33e2a957937484054ef2d2d92c6587c265a4493"},"f08314f0-6283-5506-b329-58efb2351eea":{"article":"AU604 ST9","material_id":"a4efd43f-5cc9-5431-ac33-bb451dbaf782","name":"ЛДСП EGGER 18мм Зелёный эвкалипт  AU604 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\AU604 ST9.jpg","sha256":"cc06b84e9c51a26cef47da7c1d60d3484298a88a03f3c1502316a5311ff4c4c3"},"7887dd02-486a-5bed-9798-482860ec0ff6":{"article":"AU636 ST9","material_id":"b9c398cb-3670-510b-b2d2-510358e59f00","name":"ЛДСП EGGER 18мм Фьёрд зелёный  AU636 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\AU636 ST9.jpg","sha256":"fcda46c034931adb6afb8b5e5de0aa79f673a18ce7832cf9cb7695c1ec57ae40"},"54a86550-2d44-5889-9510-f9dbd0702b83":{"article":"AU665 ST9","material_id":"501c6c99-9dea-5238-afe6-0240d7059726","name":"ЛДСП EGGER 18мм Зелёный камень  AU665 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\AU665 ST9.jpg","sha256":"83fb5da7696f0599f68539df60ae23a1fe29027bb5408f7dc3564b6848a63107"},"f68e61d2-24aa-57e8-a370-677ab4031eeb":{"article":"AU699 ST9","material_id":"89274ef9-225a-537a-a46d-4f4d9d2d15db","name":"ЛДСП EGGER 18мм Зелёный еловый  AU699 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\AU699 ST9.jpg","sha256":"ea0df344500a0dfc59bf59a4f7b0cf2f50be979b00969dc3ec22270a39230eca"},"29408c72-6e0e-5dfa-a62e-3cf9ffca4845":{"article":"DSP W960 SM","material_id":"65d9b72f-e225-568c-9fe8-a7959c1b3efa","name":"ЛДСП EGGER 18мм Белый классический  W960 SM","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\W960 SM.jpg","sha256":"88de29437cfc35307a7a82811161b8622809dc9360bb3f1998dd75fcabf28d9a","expected_size_bytes":45197},"4335fe45-c792-5598-ab14-9524362560c5":{"article":"DSP W960 SM 16мм","material_id":"516e6276-0f96-5fd9-84b6-fe95d429454c","name":"ЛДСП EGGER 16мм Белый классический  W960 SM","thickness":16,"length":2800,"width":2070,"relative_path":"EGGER\\W960 SM.jpg","sha256":"88de29437cfc35307a7a82811161b8622809dc9360bb3f1998dd75fcabf28d9a","expected_size_bytes":45197},"c8830115-2d7c-594d-b165-bd6f1d92bcfc":{"article":"F186 ST9","material_id":"9c45219f-ac3c-5cf6-8701-cab22f539e17","name":"ЛДСП EGGER 18мм Бетон Чикаго светло-серый  F186 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\F186 ST9.jpg","sha256":"69efe37d4642ca0c5d7636cf72fec9af0c0ccf3912abcffaff641fcc94b48e3b"},"7038d95d-b014-5337-b76e-e765d8824f00":{"article":"F187 ST9","material_id":"ae68e2ce-bd3b-53ff-9639-f4bcf47f67ab","name":"ЛДСП EGGER 18мм Бетон Чикаго темно-серый  F187 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\F187 ST9.jpg","sha256":"ffe3a2cd237ab8cfc9a8e06240f622f8dc1b4482ce3509385891e087180ca904"},"102df506-c359-58ff-a0e3-21803f0e5464":{"article":"F206  ST9","material_id":"9125e317-01d3-5d24-a5e3-d59198ca16d9","name":"ЛДСП EGGER 18мм Камень Пьетра Гриджиа чёрный  F206 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\F206 ST9.png","sha256":"c5e852f01d90b11f00349829425a97dd37cf1443f87b75b2eed5c270bf61637e"},"e0a159c3-1e47-5638-97b2-14ac593f7c64":{"article":"F235 ST10","material_id":"7a3459bb-b4ee-5343-9f4e-e2ad40c9c9fc","name":"ЛДСП EGGER 18мм Сланец Скиваро F235 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\F235 ST10.jpg","sha256":"65c71053b5245e41681e18275b3c1ff6320192a35daf1744d168f044933f7045"},"949f1d8f-3334-5b6b-a2c1-476a971a1877":{"article":"F243 ST10","material_id":"35fb370d-6b66-5728-bdc2-18b9463fcc49","name":"ЛДСП EGGER 18мм Мрамор Кандела cветло-серый  F243 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\F243 ST10.jpg","sha256":"6aab6b2df37ced9f0638f4723cae3b697fb89d7651ce2219fe7e9a40e9997eec"},"c0da6bd6-9f5c-5ace-a67c-db5a664e94f2":{"article":"F323 ST20","material_id":"0ec9a42f-001f-5fb0-8fc0-2cb6df092b94","name":"ЛДСП EGGER 18мм Кобра бронза  F323 ST20","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\F323 ST20.jpg","sha256":"ef64a9408ec76683f66326ec943a71c15379ea58740b076d5fc224645f69b912"},"8ee7df06-4d8a-58d8-a7c1-46706bd72774":{"article":"F433 ST10","material_id":"1e37b9a9-68cf-5065-8372-048e2fd2da62","name":"ЛДСП EGGER 18мм Лен антрацит  F433 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\F433 ST10.jpg","sha256":"125867f559d5eb30ced9c8fde8500ce07698a4452bfebb59ef11561879147366"},"5c95c33b-35e9-5f68-8572-a887c73e7e9b":{"article":"F528 ST20","material_id":"8515b573-6822-5585-a3ad-1c950ba2e41a","name":"ЛДСП EGGER 18мм Металл брашированный бронзовый  F528 ST20","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\F528 ST20.jpg","sha256":"433148c7059071b8f9f1b1b186c4975a29bd27488a98e467eef5dcd7d1988ee1"},"450c8871-e7ba-5341-95cc-135486094c67":{"article":"F637 ST10","material_id":"3886281b-9cee-58c8-ae6d-ef5f507afd34","name":"ЛДСП EGGER 18мм Хромикс белый  F637 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\F637 ST10.png","sha256":"814e84062eab457053defd2e586adf7ffab7806d85cedf06b3687809cb1602b9","expected_size_bytes":2498742},"39784716-eda7-55bb-abba-754c53c496be":{"article":"F685 ST10","material_id":"6333468c-4fc1-558f-a2a6-db701fb1481e","name":"ЛДСП EGGER 18мм Акапулько  F685 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\F685 ST10.jpg","sha256":"7b04a8cdf464878cad36021c8b0720d4209964ceb8d8015a477d77bfa647a4b3"},"440a987f-6b7d-5d4c-95b5-920ab7e3cd09":{"article":"F765 ST20","material_id":"5f973229-9864-53e8-a26b-fde8a71ac98f","name":"ЛДСП EGGER 18мм Серебристый матовый  F765 ST20","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\F765 ST20.jpg","sha256":"4c73fd9055b778439ecc3649ed5a09ce922982ac8285d55d88d4b78e1d686e21"},"336c7846-0a30-5720-8edf-f113bdf62bb3":{"article":"F800 ST9","material_id":"2a257eec-21ed-5297-aaf7-1b3d2105cce3","name":"ЛДСП EGGER 18мм Мрамор Кристалл F800 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\F800 ST9.jpg","sha256":"cc8901efa451d7747bbca300bb6c7b82a383a8555244ec27756873d2314fa24d"},"fc4f8dbe-d703-55db-bc0e-1c9204cddedb":{"article":"H1113 ST10","material_id":"f793184a-9ffb-5f54-be1a-c7b69bd9161c","name":"ЛДСП EGGER 18мм Дуб Канзас коричневый  H1113 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1113 ST10.jpg","sha256":"046c6b40f20efcb2e3801c4b45926c8f67e2b4f354b0f0f1dcc67b90dd6f8301"},"9730de5f-b0f2-5977-a415-cf35c346b9ea":{"article":"H1115 ST12","material_id":"45f8a122-a538-5013-af99-a5fe8d8675dd","name":"ЛДСП EGGER 18мм Баменда серо-бежевый  H1115 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1115 ST12.jpg","sha256":"afe6f617e99d080e83c19d339d0c51b7f7e1331381f4739df963082ddc867358"},"71a11751-ab0f-58a6-a3cd-7d5df119b456":{"article":"H1142 ST36","material_id":"a6b1feb4-2812-5b5b-acc2-fdcf868bc6de","name":"ЛМДФ EGGER 18мм Дуб Сакраменто коричневый  H1142 ST36","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1142 ST36.jpg","sha256":"f0a9d7d5acc99acdc82db7aa43a8709f938c4176857478c39ddec48ce7c62aa4"},"4c6dea15-e891-53eb-a128-d5c9642a7fa2":{"article":"H1145 ST10","material_id":"30050d4f-48c2-54ac-af71-4334d18699f9","name":"ЛДСП EGGER 18мм Дуб Бардолино Натуральный H1145 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1145 ST10.jpg","sha256":"57c5f9008e3d574bf28ae65b7af9e674edb6712f8aafb0beb0341a0ab4ce8b91"},"66a71fcd-b71f-551b-832e-77cfed4fad29":{"article":"H1176 ST37","material_id":"c3ef7f6b-8dff-554a-b831-0385a23a07ec","name":"ЛМДФ EGGER 18мм Дуб Галифакс белый H1176 ST37","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1176 ST37.jpg","sha256":"1f3fdebe85da66b2f65197c320caee934b15a0c739695bd21c7d22e9caa72cee"},"72378108-484a-5608-9373-cf0ccfaad477":{"article":"H1180 ST37","material_id":"52829507-d03b-5f92-8576-74176acc63f6","name":"ЛМДФ EGGER 18мм Дуб Галифакс натуральный H1180 ST37","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1180 ST37.jpg","sha256":"7b9eee393c5bad2258140488ae36643441011238b098ab953b27de8fcec68401"},"5c6697f6-e004-5b09-bedd-48a27240f452":{"article":"H1181 ST37","material_id":"79595a94-d7a9-5c48-a8e4-a6cb17d4dc10","name":"ЛМДФ EGGER 18мм Дуб Галифакс табак  H1181 ST37","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1181 ST37.jpg","sha256":"2de97c3b893813345d05a1c90ba4be2e3caaed9c7e54466dc2a59be1902aadfa"},"f4568b6a-6bcf-5379-8523-f7409767ecc6":{"article":"H1181 ST37 (10)","material_id":"aa4e2607-593d-50d3-b668-476c62f9526f","name":"ЛМДФ EGGER 10мм Дуб Галифакс табак  H1181 ST37","thickness":10,"length":2800,"width":2070,"relative_path":"EGGER\\H1181 ST37.jpg","sha256":"2de97c3b893813345d05a1c90ba4be2e3caaed9c7e54466dc2a59be1902aadfa","expected_size_bytes":214821},"8f6ede68-da64-5d7e-a97d-b06648c35529":{"article":"H1199 ST12","material_id":"6c050922-f8ea-5237-a263-4c9e8dc90916","name":"ЛДСП EGGER 18мм Дуб термо чёрно-коричневый  H1199 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1199 ST12.jpg","sha256":"eac002469e31a3d99072a4795162108f356009ddd7dd65f73aafe6c2151b3cfa"},"b742c6bb-f7a4-5408-81a6-b401151d4d05":{"article":"H1223 ST19","material_id":"494e704d-68a5-512c-8e3d-549f22af9cf3","name":"ЛДСП EGGER 18мм Ясень Севилья  H1223 ST19","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1223 ST19.jpg","sha256":"94ebb7329bdc4b678df31b02a45cb786cced2371468079650e0ec86cb5f39e2f"},"210824c3-17af-5bf9-8ffa-685a7c36b062":{"article":"H1225 ST12","material_id":"48c95e03-fe73-5d53-b5b5-125bc8319bee","name":"ЛДСП EGGER 18мм Ясень Тронхейм H1225 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1225 ST12.jpg","sha256":"3d557da30206232b0f8f8279b04890e46e1bb49b70741d5f4c6d441d922d0c65"},"df24416a-6e89-5478-a2a7-ea142c45f143":{"article":"H1242 ST10","material_id":"90c0ee99-1f3a-52ce-9bc5-a51656027b37","name":"ЛДСП EGGER 18мм Акация Шеффилд натуральный H1242 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1242 ST10.jpg","sha256":"7317c4fa9533938d71d363a92813f9676c78c16b7fdb1f91beeb9f263563a1ea"},"dfc34c15-502d-5768-9057-82794a10e71f":{"article":"H1250 ST36","material_id":"c9f0c59f-cf06-5606-9291-95b0b5067191","name":"ЛМДФ EGGER 18мм Ясень Наварра  H1250 ST36","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1250 ST36.jpg","sha256":"7a37b0f750b187710d6b359c9b6593ffee0e7ca8082c30be8f4d4c7915c09348"},"d567a4b5-7aaf-57d3-92c2-107c69311174":{"article":"H1277 ST9","material_id":"399654fe-8666-535e-b532-59cc9475783a","name":"ЛДСП EGGER 18мм Акация Лэйклэнд Светлая  H1277 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1277 ST9.jpg","sha256":"72100bc48e562173efe79fd5cb6dadcf697d3e5a2188c5f97403f199317240b6"},"893c603d-7b38-5207-9233-79345a95b6b7":{"article":"H1303 ST12","material_id":"b72e26aa-90da-5c64-89aa-4776d275a5cc","name":"ЛДСП EGGER 18мм Дуб Бельмонт коричневый  H1303 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1303 ST12.jpg","sha256":"e37f90f21a978e290ab4ec322ac01ad10449878dc11bcc02924047992051043a"},"27d3148a-e2ab-5d83-b467-a6742e6a8680":{"article":"H1307  ST19","material_id":"b0286b70-335a-52b3-ad55-cd82cabe6c45","name":"ЛДСП EGGER 18мм Орех Вармия коричневый  H1307 ST19","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1307 ST19.jpg","sha256":"e5b54ef9461fc48a5386d7e119b9a689b18987b337096b32f8c91a89ead2737a"},"3b7b3d98-fa56-5e09-aa85-8724592c0c58":{"article":"H1312 ST10","material_id":"74753f0f-c9fc-512b-bb2c-b6b393f4f4fb","name":"ЛДСП EGGER 18мм Дуб Уайт-Ривер песочно-бежевый  H1312 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1312 ST10.png","sha256":"82fea1f0f5dfd82e19dcfb5a882ec98dff1fb13e8164e0ec303155f7ad805603"},"beeaccb1-0704-5f6d-84e1-fb6df15ba486":{"article":"H1313 ST10","material_id":"52e3d350-a295-5857-b377-1d68943e002a","name":"ЛДСП EGGER 18мм Дуб Уайт-Ривер серо-коричневый H1313 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1313 ST10.png","sha256":"41e576cb51b76c8c97bc7c4e1fe97a31ee87d345a0ebe10f30034294a4267cfe"},"2a95e53a-6f45-5d39-b96d-6de77a9879f0":{"article":"H1318  ST10","material_id":"00cf679d-fd5d-5c4b-ac09-7b22882c99a3","name":"ЛДСП EGGER 18мм Дикий дуб натуральный  H1318 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1318 ST10.png","sha256":"3f80f2f1d630068c7c60866b779657d9bcfb4c4bad84d636765ae29d2c8ca9e8"},"3ee8a0a9-2e21-5935-b7c1-08f7b5b6041d":{"article":"H1330 ST10","material_id":"a1ad079f-ccae-5aa8-8273-1abbfa4fac1e","name":"ЛДСП EGGER 18мм Дуб Санта-Фе винтаж  H1330 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1330 ST10.png","sha256":"501a5e0423c40bd055d8c82a6b744d52674e59015b8a7d361452b6bee97d5b8a"},"89007363-e9f7-5795-82df-cb06f0e8d385":{"article":"H1344 ST32","material_id":"f0e4076f-40c7-5579-bbca-c60f76f6fb86","name":"ЛМДФ EGGER 18мм Дуб Шерман коньяк коричневый  H1344 ST32","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1344 ST32.jpg","sha256":"95bac316081627060cd51b1832aac88f5c20f27234a55931c5d0bd97a187cc52"},"c581a18e-32a6-59f4-9c49-db46788d5341":{"article":"H1346 ST32","material_id":"294c6409-6b73-586a-83e3-fb43c9325abb","name":"ЛМДФ EGGER 18мм Дуб Шерман антрацит  H1346 ST32","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1346 ST32.png","sha256":"76591f60222851855794e706a7b82d93567a20e6df9de79254e19c6708ab8a61"},"91cd7351-0fc0-57bc-8b63-00207de6e3c0":{"article":"H1362 ST12","material_id":"b9eed0dc-9a14-5f67-89a7-e7ca4b0d0dd5","name":"ЛДСП EGGER 18мм Дуб Барония светлый 18 мм H1362 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1362 ST12.jpg","sha256":"443ee19983157bd63aa89ea1b263c1b16edacd32d59d32ee751237958538fc4c"},"07d71e40-409b-5f92-980a-d435b86009dc":{"article":"H1367 ST40","material_id":"3a52520b-8f9d-58d2-bd3f-d6895591d574","name":"ЛМДФ EGGER 18мм Дуб Каселла натуральный светлый  H1367 ST40","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1367 ST40.jpg","sha256":"e8c138b948d35f8b67b8cc390968b8ced6a6406e62dacb4d9bf9f5f19db6b01a"},"6b566323-0d7e-5219-a0f2-a0b8b4e45f77":{"article":"H1385  ST40","material_id":"8a6b6480-c865-5884-8b41-f3e26230809b","name":"ЛМДФ EGGER 18мм Дуб Каселла натуральный 18 мм H1385 ST40","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1385 ST40.jpg","sha256":"bee4311d201e13b4f27c3ee5b0de44e51c41a942eb59f915983265db1426f93f"},"2153511e-b7b1-5717-8292-a6de469f10ed":{"article":"H1385  ST40 (10мм)","material_id":"e6416faf-df0e-5cd3-b7ba-8ab78e4dfa29","name":"ЛМДФ EGGER 10мм Дуб Каселла натуральный 18 мм H1385 ST40","thickness":10,"length":2800,"width":2070,"relative_path":"EGGER\\H1385 ST40.jpg","sha256":"bee4311d201e13b4f27c3ee5b0de44e51c41a942eb59f915983265db1426f93f","expected_size_bytes":143579},"d1f9a73b-7d9c-5de6-a22b-c582de96da04":{"article":"H1386 ST40","material_id":"802897d6-7c29-5e22-8830-1025f08a0d66","name":"ЛМДФ EGGER 18мм Дуб Каселла коричневый H1386 ST40","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1386 ST40.jpg","sha256":"c765ae8e3169a08bf9a1b94b31dd13cb2db735eb1409ca72c64a4b88ac07d153"},"31dd8ce6-ee18-56b1-b677-95ce635a55e8":{"article":"H1399 ST10","material_id":"08ed08a8-81d3-5e6d-a752-6c5616f0a12e","name":"ЛДСП EGGER 18мм Дуб Денвер трюфель  H1399 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1399 ST10.jpg","sha256":"d4f27372af6e57ef1a51d63f4db613045878d39be09cd4f6be7d8eb4b95ddd56"},"bde5d6ea-3bcd-5cf1-bbbe-65d00ab32a23":{"article":"H1401 ST22","material_id":"97c1c25d-c0a1-5228-9227-42a9400e4e22","name":"ЛДСП EGGER 18мм Сосна Касцина  H1401 ST22","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1401 ST22.jpg","sha256":"8cd2c81f4587661eb69a9a996b08f2303da28291fd8a323211e22e850e6f4de4"},"35f3b11f-8830-5104-a254-bfe2addb051f":{"article":"H1487 ST22","material_id":"7a7835f6-3b56-53df-b8de-7c143ae040d6","name":"ЛДСП EGGER 18мм Пихта Брамберг H1487 ST22","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1487 ST22.jpg","sha256":"60cdb132a17c5cdc84e3703438e74e7b855dfce34b655b684a3f108c06ed83d5"},"a406364e-fd15-5247-a3c4-a06c3f35bdf7":{"article":"H1636 ST12","material_id":"465af238-c55d-508d-837b-c36d18218456","name":"ЛДСП EGGER 18мм Вишня Локарно  H1636 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1636 ST12.jpg","sha256":"79e19652b9e071e6cc56dbbeba216bbb65f8aeadfaa925e9013a029131a7323a"},"fd108891-d9d1-5030-97df-da43eecde9fc":{"article":"H1710 ST10","material_id":"b71b81c9-4db3-524f-b967-0bc140b1a1c1","name":"ЛДСП EGGER 18мм Каштан Кентукки песочный  H1710 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1710 ST10.png","sha256":"613d8e6c1728019c07b6bd926e069b04a1dc561a043b42ac566c3031c7429407"},"a6edc510-5f14-5728-a605-1281023bec59":{"article":"H1714 ST19","material_id":"a84d93e0-2445-5b2a-8f5e-01a7383c1a86","name":"ЛДСП EGGER 18мм Орех Линкольн  H1714 ST19","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1714 ST19.png","sha256":"a31e62c06883c88fc73bbcd227e8bd4ad58b0664069cecafcb2dabb452e70dd2"},"ec53aee7-9146-50d0-8739-9131c3436a9e":{"article":"H1715 ST12","material_id":"0b178083-3476-5d3d-bf11-cbed9daaeb45","name":"ЛДСП EGGER 18мм Орех Парона H1715 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1715 ST12.jpg","sha256":"f43a0073a8641f0bee93be0c6633a5f88779bee30edb84adace020b8236d045c"},"47d7251b-901a-50ca-b0a1-21256efa5a78":{"article":"H1732 ST9","material_id":"09cd8e21-6f20-5e95-ab28-c851a3d207bf","name":"ЛДСП EGGER 18мм Берёза песочная  H1732 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1732 ST9.jpg","sha256":"0e5575f17b30d93ddb5b5a96489940cae4266f514708c4a5027f44ee70526393"},"59ef1f6d-94cb-5187-b1b3-dac24572a03f":{"article":"H1910 ST9","material_id":"b5e04c3c-7ed2-5db5-be36-380819db7845","name":"ЛДСП EGGER 18мм Бук луговой  H1910 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H1910 ST9.jpg","sha256":"b46a0f655977cdf978ebd45e06b5686242618202f5d3f2093dfaf7b439dd352d"},"d3afe1fe-3825-5019-bedc-dbc09c4dd78e":{"article":"H2033 ST10","material_id":"db04d5f2-9ee3-5466-9031-0f6d963e08e0","name":"ЛДСП EGGER 18мм Дуб Хантон тёмный  H2033 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H2033 ST10.jpg","sha256":"492ee564c0f8da625d830d77e5470f667fd169f1cad5a347ff4a581ef4620da4"},"3c61d4ae-6a3a-556f-9c5d-7a05774c7db5":{"article":"H3003 ST19","material_id":"6d67cd50-05b2-5da2-b5b7-1fd3d0b97507","name":"ЛДСП EGGER 18мм Дуб Норидж  H3003 ST19","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3003 ST19.jpg","sha256":"27abc9d8bdc1713b21d531adea672fbd6c2137fcd0fc1d49554e995f1f8e3726"},"83c6d2c1-e4bf-5786-9c27-94974e4a8ef8":{"article":"H3012 ST22","material_id":"3876f6cf-f761-59e8-ac66-78b8d7bedfc7","name":"ЛДСП EGGER 18мм Кокоболо натуральный H3012 ST22","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3012 ST22.jpg","sha256":"76b3e78e8ae4ac8618b07254f33249543bb6d41c679d9b2b93e14f97e4f69537"},"7f7091dd-f790-53e2-be26-268fae7a7e6a":{"article":"H3043 ST12","material_id":"d0c78abc-5b66-5c38-8032-dcfcf951fd84","name":"ЛДСП EGGER 18мм Эвкалипт тёмно-коричневый H3043 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3043 ST12.jpg","sha256":"19654d67ee20646b849951bdbf3a8456fa7644a48387df16a61d2bde8e20157b"},"3a945278-25a4-5945-a504-d67aff51d7d9":{"article":"H305 ST12","material_id":"c21682a7-a1fc-5b4e-a7af-de32f9ad61fc","name":"ЛДСП EGGER 18мм Дуб Тонсберг натуральный  H305 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H305 ST12.jpg","sha256":"bfb2c53dabf515794f942beebdb32cd7b4ae1bf33cf24674b616412ccefb1af1"},"187abcf0-cc3d-555c-9dcf-451cf881e43f":{"article":"H309 ST12","material_id":"7ac7e8b0-9f8e-53b4-9a51-b0286a6b3f1a","name":"ЛДСП EGGER 18мм Дуб Тонсберг коричневый  H309 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H309 ST12.jpg","sha256":"a8d2415a17901bd2b4620e68c266289975f50dc3dd431e5a2a5a73a0cb851c4d"},"9f3f9874-1518-5c9d-8176-ee7bd138616b":{"article":"H3131 ST12","material_id":"3d4a1ad5-fc73-59fb-8965-2056045c1f7b","name":"ЛДСП EGGER 18мм Дуб Давос натуральный  H3131 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3131 ST12.jpg","sha256":"d3d7437beb5f3a3ab58eaa7b842950c1fb3d6542283fa6625fe07a5fbcd09d06"},"3b46a755-b3de-577e-83c1-bbb6f568ca11":{"article":"H3133 ST12","material_id":"33398935-461d-581a-958b-4d44367fec6c","name":"ЛДСП EGGER 18мм Дуб Давос трюфель  H3133 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3133 ST12.jpg","sha256":"8a5905cc09acfb881b391c03737ee07d05cc7ba0297760ebcc185055fee4ee48"},"59d14774-040b-5615-8d34-4596ff1e6ef9":{"article":"H3146 ST19","material_id":"83cd0bde-c84c-55b5-8da9-50ca60d797a6","name":"ЛДСП EGGER 18мм Дуб Лоренцо бежево-серый  H3146 ST19","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3146 ST19.png","sha256":"513ab3abc58384f8c7e0a708cd203849ff83bcaff5be739d849cde7bc89215d7"},"85adca63-6aee-52e5-8d03-92dd4283bd2c":{"article":"H3152 ST19","material_id":"99510d77-ea6a-54c3-b340-8e5731dc7d4d","name":"ЛДСП EGGER 18мм Дуб Виченца белёный  H3152 ST19","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3152 ST19.jpg","sha256":"64a7ed9d6b72a6f6ec5baae9ee4a20e41d082b906494be6f4f7e3f2aaf7c48e5"},"a93f39f5-2201-553c-a31b-f7d926042e37":{"article":"H3154 ST36","material_id":"91528076-7f8b-57be-ae81-5c0bca838b58","name":"ЛМДФ EGGER 18мм Дуб Чарльстон тёмно-коричневый  H3154 ST36","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3154 ST36.jpg","sha256":"66d46c6580b7873e956e3daf09ac302581aa8a91180fb4ca487ee639a918906a"},"b462111e-8920-54e5-a05d-06bbe6ae0179":{"article":"H3156 ST12","material_id":"037425a5-da5a-5efc-a11d-62727ca91a7f","name":"ЛДСП EGGER 18мм Дуб Корбридж серый  H3156 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3156 ST12.png","sha256":"ad001db34e331afad3d288c59c6734f7e970d9b139d1676433a9d6fd6cbbed6d","expected_size_bytes":2353025},"7385ee74-a3b9-5e73-a69f-326071b955a4":{"article":"H3157  ST12","material_id":"ff6a26c6-a7ca-5eb7-88c3-a80e5c93553b","name":"ЛДСП EGGER 18мм Дуб Винченца  H3157 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3157 ST12.png","sha256":"1a43651bbbbbf6634b4295bf47f9f5a9bd7d097d601cf3b614778c582d895adf"},"4956df1c-5f02-525a-a0a2-67dd6ec9b3c8":{"article":"H3170 ST12","material_id":"4c8dc3ab-5b78-5ac1-9ad9-58dd2d8dfa17","name":"ЛДСП EGGER 18мм Дуб Кендал натуральный H3170 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3170 ST12.jpg","sha256":"6dc745acd7da430c9ef698cd01198b67f7e6d17dc289ce38a0fa96ac51c96f02"},"d1e0afde-3fc8-5867-a224-84e9b612c2b5":{"article":"H3176 ST37","material_id":"5fbc5d43-af3f-5530-a35f-e4e6d22da9c3","name":"ЛМДФ EGGER 18мм Дуб Галифакс олово  H3176 ST37","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3176 ST37.jpg","sha256":"2852b0e8530a52ef291fc2b49c208f347726648118b186c3f64147385ecaff9a"},"30a31c67-938b-5498-b6e9-b92c7554749e":{"article":"H3190 ST19","material_id":"fcbd4eb1-0d71-5159-a033-fe13e9e1d627","name":"ЛДСП EGGER 18мм Металлик Файнлайн антрацит  H3190 ST19","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3190 ST19.png","sha256":"32910d156df8ec299e62cfec4bb54aaaa1d0a46b867685764743fd346faef8c0"},"c6b14ce5-3146-53ec-a752-b30cf5dc7c0d":{"article":"H3195 ST19","material_id":"ee0f45e0-64e3-5224-b53f-23419a3518ac","name":"ЛДСП EGGER 18мм Файнлайн белый H3195 ST19","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3195 ST19.jpg","sha256":"0b3ed94a763918fe605fc491fdcde86feba07e4fd0359dcfea1283a8fcb9170b"},"ca6b0bca-5519-5561-ac60-dc0f27dd78e8":{"article":"H3197 ST19","material_id":"c1035c3b-a4af-57a6-a8a2-b0b884873cdb","name":"ЛДСП EGGER 18мм Файнлайн средне-серый  H3197 ST19","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3197 ST19.jpg","sha256":"cf7892de0186b6352cdb1e4302b216cbe5d47ad0c89c49c29daeeb275d7189e3"},"99c92b31-6f62-5271-8bb3-904161b04003":{"article":"H3198 ST19","material_id":"05f3df25-1ef1-5317-89fe-640b7ffa5512","name":"ЛДСП EGGER 18мм Файнлайн тёмно-серый  H3198 ST19","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3198 ST19.jpg","sha256":"7f8d743725632551e5f0385b6990bf5b26bfbc03ca8f1c5a205539ee1b3db2e4"},"0a3e77ba-0a50-5e72-919c-8c8370015f7f":{"article":"H3303 ST10","material_id":"e46788c6-8d15-5421-96f5-8f2e78f34d65","name":"ЛДСП EGGER 18мм Дуб Гамильтон натуральный  H3303 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3303 ST10.jpg","sha256":"ad03b84e5bc769740aee01cf22ee102e93c20ceec126349b3712877d9f244191"},"e28bcb57-4cae-591a-870b-e550d9f3f89e":{"article":"H3309 ST28","material_id":"f7f4501d-4123-5748-93c7-c1923f215913","name":"ЛМДФ EGGER 18мм Дуб Гладстоун песочный  H3309 ST28","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3309 ST28.jpg","sha256":"dc084b45f0217b49e332f6f6028d741e3d36c450b32d3d9cabe365e1b3c91293"},"5229a0df-e9bd-5522-a8d7-1fe7c09e4469":{"article":"H3317 ST28","material_id":"22dc195c-eeb2-533b-8aa7-9338d4d15171","name":"ЛМДФ EGGER 18мм Дуб Кунео коричневый  H3317 ST28","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3317 ST28.jpg","sha256":"4be6c65779cffdcd3a70bafd530da3124df4f6134713921493254cd008a05f4d"},"d54bbe3e-e1f3-50e8-8227-27044f8e5edd":{"article":"H3325 ST28","material_id":"653e4fd2-cd81-5f23-b374-5d969ef3d543","name":"ЛМДФ EGGER 18мм Дуб Гладстоун табак  H3325 ST28","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3325 ST28.jpg","sha256":"d3d8325d6aadf57bde12eba37fe5e33fb70cecbd19ee1b6de6675e03ec551928"},"7ad794f1-8040-5033-b0e4-bed421bb109c":{"article":"H3359 ST32","material_id":"e78b10ba-96b5-5d44-b257-97bdd872f5d8","name":"ЛМДФ EGGER 18мм Дуб Давенпорт натуральный светлый  H3359 ST32","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3359 ST32.jpg","sha256":"9352148daf85a3bf5fa984acc09af06c3df11edeb5e3ff98d89ce0eda2b1326f"},"0ef6b63e-814e-52ce-a481-dcd9b0ca5677":{"article":"H3395 ST12","material_id":"3e6e7772-464b-582a-972f-ef56cfcafeba","name":"ЛДСП EGGER 18мм Дуб Корбридж натуральный H3395 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3395 ST12.png","sha256":"c303e09d64a42f8d32648685ecebd9841bb909f86f2afdd0f05891fba7623df8","expected_size_bytes":2754232},"721c853c-3229-572b-aaac-321a63eaa599":{"article":"H3395 ST12 (10мм)","material_id":"9b916bd8-60e0-5474-82d0-8aff7be22b08","name":"ЛДСП EGGER 10мм Дуб Корбридж натуральный H3395 ST12","thickness":10,"length":2800,"width":2070,"relative_path":"EGGER\\H3395 ST12.png","sha256":"c303e09d64a42f8d32648685ecebd9841bb909f86f2afdd0f05891fba7623df8","expected_size_bytes":2754232},"0cb46b8b-1161-58b7-a8a9-06f1165f27c9":{"article":"H3398 ST12","material_id":"fcf92f87-1d7e-555d-8c12-bf2029ec204a","name":"ЛДСП EGGER 18мм Дуб Кендал коньяк  H3398 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3398 ST12.jpg","sha256":"dff427755706ef0729369fc2cb06fa1dca440ea26fd04911d4e125f926a2fce7"},"cc2d31a7-16f7-5d10-aabd-758099a77fb8":{"article":"H3430 ST22","material_id":"2a70fd8f-70d0-5c09-b7c1-d78ed4cfe179","name":"ЛДСП EGGER 18мм Сосна Аланд белая  H3430 ST22","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3430 ST22.jpg","sha256":"22a5a6a284367f5d0f21d93186383f9c50a353fbe9397c0ce8721eefa6733e8a"},"0ccfe0dc-c0f6-5e75-bf43-ff0f10fd328d":{"article":"H3433 ST22","material_id":"a71fb753-5b4e-53d7-a273-6238add399b9","name":"ЛДСП EGGER 18мм Сосна Аланд полярная  H3433 ST22","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3433 ST22.jpg","sha256":"7665cdb90aa995fc3a04df3b2029dc9dbd6d6d0fb2437f01667b1c39b88a48e7"},"86cc4f65-7c7e-5cc7-9601-818a1010e263":{"article":"H3450 ST22","material_id":"6ba87fe2-2263-549f-a737-83838416c615","name":"ЛДСП EGGER 18мм Флитвуд белый  H3450 ST22","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3450 ST22.jpg","sha256":"b1e099ca3353e6ee99087febd2a7efcd1f2e536d68a85ebb2f29c64b9660a29a"},"4aea65ee-9aa6-5341-8b42-36da9f4f9db5":{"article":"H3700 ST10","material_id":"048bd7f2-3182-50ac-8828-90dadfae8265","name":"ЛДСП EGGER 18мм Орех Пацифик Натуральный H3700 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3700 ST10.jpg","sha256":"171c4a6395e435de19e620fefd13ea42e091405c77b8db60f57c77ecd710ef06"},"c74fd537-61e7-5817-927e-f818962a6e85":{"article":"H3702 ST10","material_id":"fab6973f-de7f-5a3d-a57f-a581b95586f7","name":"ЛДСП EGGER 18мм Орех Пацифик Табак H3702 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3702 ST10.jpg","sha256":"bf9dc9a7f225a968ba7cff6980caf01a998e7bd4b469c3020ae42acaf43549b5"},"5a5dfb89-4233-54b3-b595-4d8acb551283":{"article":"H3710 ST12","material_id":"28ef2d15-0a8d-5d6d-afd1-73aed2c01359","name":"ЛДСП EGGER 18мм Орех Карини натуральный  H3710 ST12","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3710 ST12.png","sha256":"2e66364ecaafac6f675c0d98380b70aaa3239a90f34e24cdd5cebaceba1f275a","expected_size_bytes":2564490},"adb13cf6-9919-5822-a4cd-8a5d259f175e":{"article":"H3710 ST12 (10 мм)","material_id":"6b5d80a1-8264-5027-bb68-e837ef8ec495","name":"ЛДСП EGGER 10мм Орех Карини натуральный  H3710 ST12","thickness":10,"length":2800,"width":2070,"relative_path":"EGGER\\H3710 ST12.png","sha256":"2e66364ecaafac6f675c0d98380b70aaa3239a90f34e24cdd5cebaceba1f275a","expected_size_bytes":2564490},"3e90d8d0-f185-5a05-ac3d-fa3ab97c7f8e":{"article":"H3710 ST12 (25мм)","material_id":"d0004ae6-c7e5-5105-b234-eff06ac26249","name":"ЛДСП EGGER 25мм Орех Карини натуральный  H3710 ST12","thickness":25,"length":2800,"width":2070,"relative_path":"EGGER\\H3710 ST12.png","sha256":"2e66364ecaafac6f675c0d98380b70aaa3239a90f34e24cdd5cebaceba1f275a","expected_size_bytes":2564490},"7f8384e3-2a08-5bbe-af1c-f3dc26081dbf":{"article":"H3710 ST12 16мм","material_id":"38d73db4-87f8-511a-af5a-94a08ee8e237","name":"ЛДСП EGGER 16мм Орех Карини натуральный  H3710 ST12","thickness":16,"length":2800,"width":2070,"relative_path":"EGGER\\H3710 ST12.png","sha256":"2e66364ecaafac6f675c0d98380b70aaa3239a90f34e24cdd5cebaceba1f275a","expected_size_bytes":2564490},"0ac0ca40-0f5f-5fbd-8b18-e68ba3095637":{"article":"H3730 ST10","material_id":"eeb2cfec-762f-5f47-ad70-9fd09945e8a7","name":"ЛДСП EGGER 18мм Гикори натуральный  H3730 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3730 ST10.jpg","sha256":"40a02a81bbc7462698898b04e1f47d52796befe03b245a726fbb2cf7eef40a49"},"2b36032d-2a60-50c2-a4b6-870c0a5af545":{"article":"H3734 ST9","material_id":"450a0c21-487d-5c60-bd82-fba0ed4ea591","name":"ЛДСП EGGER 18мм Орех Дижон натуральный H3734 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3734 ST9.jpg","sha256":"e6d1f23a9dfe13e6d2614aa4be186a58a137ab379a9274f906a09ee2be8bc55e"},"388df83c-edd1-538a-9d26-43f069aeadd1":{"article":"H3787 ST19","material_id":"9816272d-c587-5218-b201-502a77c6a73b","name":"ЛДСП EGGER 18мм  Древесина Боливар коричневая  H3787 ST19","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3787 ST19.png","sha256":"425b113de3e8e0723a62fba6c59d2c71c9b5e3eb9293cc378db92c392d0d9a0f"},"9339d566-577f-5e25-bec9-b272cabd14bf":{"article":"H3840 ST9","material_id":"d4797a55-25d0-501c-8cea-c3964fb24de7","name":"ЛДСП EGGER 18мм Клён Мандаль натуральный  H3840 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3840 ST9.jpg","sha256":"ffa412d2779f3b174c670de6aa62a36b67777eaecd247762ea0014742c9a900c"},"031add1e-34bb-5e4d-ac16-2a26b7ead181":{"article":"H3860 ST9","material_id":"a763a342-c236-5ea1-b72e-10019bd1bac3","name":"ЛДСП EGGER 18мм Клён сахарный шампань  H3860 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\H3860 ST9.jpg","sha256":"600e52d2ddfbf139cacc9b782d23f30fc29a1c4b790c2fb9cd3441128655a852"},"50cd7d30-02e1-5d64-a683-07ee0a0b48b2":{"article":"U104 ST9","material_id":"c62f5abe-2867-5c5c-87be-b3b6bfb9c040","name":"ЛДСП EGGER 18мм Алебастр белый  U104 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U104 ST9.jpg","sha256":"8757bd754e1654d1bb41058dee1ddd31c76c171ac8a9463f40d7e9497baff821"},"73950178-904b-56ac-acad-cc3d48ba4560":{"article":"U113 ST9","material_id":"e06b9113-c0c7-559f-a192-5c010b5e3788","name":"ЛДСП EGGER 18мм Коттон бежевый  U113 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U113 ST9.jpg","sha256":"792c7e1724a9d6c1a9712c9546793c08e887bf47c4dc23a96ac9036faeb18f77"},"c19d5e04-34e8-5f4f-b8d5-85ad1a05952d":{"article":"U156 ST9","material_id":"12d35e4e-ff87-511f-b7f9-b958808d19a0","name":"ЛДСП EGGER 18мм Бежевый песок  U156 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U156 ST9.jpg","sha256":"e04d1f42485500531036376a108034ea75f07d3000f96d4d0288b0003f62df1b"},"cef9614d-3a3a-5d55-807b-35a9a8782c34":{"article":"U156 ST9 (16)","material_id":"f7f5ca06-557a-5a27-a69a-7c4c82cc6279","name":"ЛДСП EGGER 16мм Бежевый песок  U156 ST9","thickness":16,"length":2800,"width":2070,"relative_path":"EGGER\\U156 ST9.jpg","sha256":"e04d1f42485500531036376a108034ea75f07d3000f96d4d0288b0003f62df1b","expected_size_bytes":30367},"35ec3941-109e-5787-b2fe-6e34e717728f":{"article":"U201 ST9","material_id":"e3f85963-e155-5091-95f0-f5be7b92a648","name":"ЛДСП EGGER 18мм Серая галька U201 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U201 ST9.jpg","sha256":"f76782eaf68f81f6c4bb8a0b53ece4fa5300c996ac28637489625631cd41308c"},"e5cef60a-1527-5efc-ba39-82fda9a119dd":{"article":"U211 ST9","material_id":"949c6db2-8947-5b80-be6c-2242d23829e3","name":"ЛДСП EGGER 18мм Миндаль бежевый  U211 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U211 ST9.jpg","sha256":"ba01d6aa488c0653db13ab91b371fb4ea97723ab1db585635a1b9fce47003bdc"},"774c25ba-8624-53db-9832-6b6006ed3b9b":{"article":"U216 ST9","material_id":"84c3b72c-f02c-5fa2-a12f-590210e4847b","name":"ЛДСП EGGER 18мм Камель бежевый U216 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U216 ST9.jpg","sha256":"f8784305972328c7ae247eddf0304a1bbaf37e0fd87396187db64cd4a4ea476c"},"2b23daeb-73bf-5f32-962f-6b1308870f87":{"article":"U216 ST9 10мм","material_id":"838bea7f-88f1-5e79-9011-c4317da777cd","name":"ЛДСП EGGER 10мм Камель бежевый U216 ST9","thickness":10,"length":2800,"width":2070,"relative_path":"EGGER\\U216 ST9.jpg","sha256":"f8784305972328c7ae247eddf0304a1bbaf37e0fd87396187db64cd4a4ea476c","expected_size_bytes":8609},"70e755ee-f460-51d2-8c4d-df50ec4e41bf":{"article":"U222 ST9","material_id":"befd563b-72b4-591e-a4a5-bfbd2ffe2faa","name":"ЛДСП EGGER 18мм Крем бежевый  U222 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U222 ST9.jpg","sha256":"95808fc535beef8cf222ca6e9711e69b6a69d8dee9fbdd8e212d8ac24a6ae09b"},"39e26ddd-0979-5d3f-8a91-2a7dce4a94e6":{"article":"U311 ST9","material_id":"930730f4-da7a-5a14-a21e-4b8de4e4dcd2","name":"ЛДСП EGGER 18мм Бургундский красный  U311 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U311 ST9.jpg","sha256":"2eb99d69ba2f16f53c1aed15219a003a295b471d9556ea62b18a6e39d03033d1"},"b5ee264d-873c-593c-a078-5cc02cf18b1d":{"article":"U311 ST9 (10мм)","material_id":"e49b0a40-31c5-5b7e-81af-702588b228f0","name":"ЛДСП EGGER 10мм Бургундский красный  U311 ST9","thickness":10,"length":2800,"width":2070,"relative_path":"EGGER\\U311 ST9.jpg","sha256":"2eb99d69ba2f16f53c1aed15219a003a295b471d9556ea62b18a6e39d03033d1","expected_size_bytes":18601},"48ff454e-8d02-5501-a1b8-43f71f29ac36":{"article":"U599 ST9","material_id":"2d9ae5e5-4415-527b-80bc-fb6a8ae2871c","name":"ЛДСП EGGER 18мм Индиго синий  U599 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U599 ST9.jpg","sha256":"96a5b5e8307019a79717a72e0dc6589eb497782f4eead172d096507839ca22e7"},"85cde312-4722-53cc-be9f-85d36d01b6d1":{"article":"U600 ST9","material_id":"bdd95a97-6416-5a83-a97d-86be5727fdec","name":"ЛДСП EGGER 18мм Зелёный май  U600 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U600 ST9.png","sha256":"22ff7181227d00c8563f82e4a37d3f0672780c9e87c2ee7f34067cbe9084b332"},"81725a3c-ea1f-5027-a7d7-1cfee815165f":{"article":"U638 ST9","material_id":"1a3f0311-4bb7-5704-aac1-aabc20c96583","name":"ЛДСП EGGER 18мм Зелёный шалфей U638 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U638 ST9.jpg","sha256":"e1e2d25aa9bd4da068f9cdffe9f3e9f691b71e8697efe5394099eb178cad70d4"},"54c3caf4-406d-565a-aea9-1a54308b08da":{"article":"U702 ST9","material_id":"531f3f67-0c50-5338-9a41-9177c5c084d9","name":"ЛДСП EGGER 18мм Кашемир серый  U702 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U702 ST9.jpg","sha256":"e20b7df8eb33916cbd0fdfcae4ee904b4de0859d2420e7f051871190612a80ee"},"2b1071c5-3a8a-5ea2-9de9-a50753c09368":{"article":"U705 ST9","material_id":"b64416f9-91b3-52ea-b75c-1f361b4f4592","name":"ЛДСП EGGER 18мм Ангора серая  U705 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U705 ST9.jpg","sha256":"2d2181fb09706582fb79484a073f2eb94f034dc06859231ccdb4013b0358c2ee"},"13e4f8c0-9cf3-569c-96db-c1743a731519":{"article":"U707 ST9","material_id":"86fe61fc-72c1-5e98-9a66-c42d4a4e925a","name":"ЛДСП EGGER 18мм Шелк серый  U707 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U707 ST9.jpg","sha256":"c6249cb8b85c007dffb2173d9513d754f80b74c5a72d7f6904eb4df437958d28"},"37e8c91a-b521-53ed-bafe-24557298c8df":{"article":"U708 ST9","material_id":"da934f7f-582a-5396-a451-0b8735cb42c9","name":"ЛДСП EGGER 18мм Светло-серый  U708 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U708 ST9.jpg","sha256":"84972b0ec3b87d40fc3068902d3cec3c22012b408108b8dfb23369f2b3bb572f"},"52631121-7c07-56f4-9359-8f504be11b29":{"article":"U727 ST9","material_id":"647003d0-6164-53a1-b980-e55ba6ec2a41","name":"ЛДСП EGGER 18мм Серый Камень  U727 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U727 ST9.jpg","sha256":"739e26c7db508fac9ede6c80f21d471205efe16c861b53c267ffad905f288ded"},"b1adc91a-727f-5df5-b3fb-1d23c22663fd":{"article":"U732 ST9","material_id":"62b5172c-485c-58ce-87a2-81f58b0e1368","name":"ЛДСП EGGER 18мм Серый пыльный  U732 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U732 ST9.jpg","sha256":"f38d9ee83ddb22ac15ec64393b230c8c367db9d6ca198f61ae82b0c97fd1915e"},"801c7064-179f-5193-ac4a-ea92469cd606":{"article":"U740 ST9","material_id":"ede4957f-7e5c-582c-b606-5b525516e853","name":"ЛДСП EGGER 18мм Серо-коричневый тёмный  U740 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U740 ST9.jpg","sha256":"2c61e5b400b711f90933e0360d9af2ce4b2175144d1ddb34572289a5c4d03e9a"},"84a2f97b-2afb-57ef-97bb-4528fecc4cd0":{"article":"U741 ST9","material_id":"20623947-e728-54ad-bf51-ddb91a5e8798","name":"ЛДСП EGGER 18мм Лава серая U741 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U741 ST9.jpg","sha256":"b2de3979d6e18d7511b4f4d11cac27e0e5527005e79d96f6594964c48d842d47"},"c8b28db9-bf71-58ad-a7ef-195c281320b3":{"article":"U748 ST9","material_id":"05a3731b-f9ae-5234-a856-3aa922c6b3f5","name":"ЛДСП EGGER 18мм Трюфель коричневый  U748 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U748 ST9.jpg","sha256":"c04fe6e31086e8df82341ddb16cfbfb8448bbaf5cac736d3fe68f60c1dd9843b"},"0ff12e3b-e2a8-5608-97d3-8e5b22a6c66d":{"article":"U750 ST9","material_id":"72f48780-562c-57bc-a4d9-1d6d9ef89e07","name":"ЛДСП EGGER 18мм Ярко-серый  U750 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U750 ST9.jpg","sha256":"159fc3157e469bc67778e131659be39988c3a3cbfd7220951192b91f86755347"},"5bb80199-8266-5bdb-a33f-9721ac451ca1":{"article":"U767 ST9","material_id":"f47fc2cb-f9b8-57c1-a113-dd99bcb6090a","name":"ЛДСП EGGER 18мм Кубанит серый  U767 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U767 ST9.jpg","sha256":"4e92190de33e808e304ac10d50fb6cde240a43e5d7861e7f5812b3e046c15c6e"},"d4c62ad4-4f57-5388-b148-fec2dcc1cbfc":{"article":"U775 ST9","material_id":"85026550-5dc8-5426-aed3-555fe5f6e5dd","name":"ЛДСП EGGER 18мм Серый дымчатый (Бело-серый) U775 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U775 ST9.jpg","sha256":"ad85c76bb93d23876c3d46805c341d8f979e4eb371d03317922e942d83f08afe"},"c3cbd83f-2462-5384-8e6a-eaf5b0f5fcbe":{"article":"U780 ST9","material_id":"88ffed14-09e0-5089-9ed8-07a8a7060e3c","name":"ЛДСП EGGER 18мм Серый монументальный 18 мм U780 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U780 ST9.jpg","sha256":"c30ab86d6faf1fe2b85ef9c04d5413794544675539413803dfe8032b82b3c08a"},"987a5a5a-c8e7-53e0-85a3-2dea7e8866bb":{"article":"U788 ST9","material_id":"4926eccb-0ff5-53bc-9d5d-dc99fbaf6a39","name":"ЛДСП EGGER 18мм Арктика серый  U788 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U788 ST9.jpg","sha256":"ddcfe7a2e4ee69c23ebb63ca16e3096ceff87b168a1fa61b65963216dd03ea21"},"477348c0-b685-56ae-9171-40129fe4a056":{"article":"U830 ST9","material_id":"79491d3f-cc46-5e4a-a961-48558c80d4ad","name":"ЛДСП EGGER 18мм Карамель нюд  U830 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U830 ST9.png","sha256":"632af8611e3a1383282296b0ac589e2a2773562914a613c0c5f9eb41eefae01b"},"2666f3c2-a691-5578-8657-8f680310d149":{"article":"U899 ST9","material_id":"4e6ac78e-7a31-5bb1-b87e-1feda991f64a","name":"ЛДСП EGGER 18мм Нежный чёрный  U899 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U899 ST9.jpg","sha256":"49e8305c5fbf44c964a220f35abbfb8dd278c1dba7dbb9611451cc26cb93910d"},"1dffd171-c217-5dfc-afd4-03c876690a99":{"article":"U899 ST9 (16мм)","material_id":"ec1506d3-d4f9-5cde-a06f-2f74b1175972","name":"ЛДСП EGGER 16мм Нежный чёрный  U899 ST9","thickness":16,"length":2800,"width":2070,"relative_path":"EGGER\\U899 ST9.jpg","sha256":"49e8305c5fbf44c964a220f35abbfb8dd278c1dba7dbb9611451cc26cb93910d","expected_size_bytes":12919},"2f35c09d-5f44-5c0b-b160-d45ca83726dc":{"article":"U960 ST9","material_id":"9348737c-5a4b-5847-af04-92589a195ef7","name":"ЛДСП EGGER 18мм Оникс серый  U960 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U960 ST9.jpg","sha256":"17c83cd05d98c43354d77b3ac41b620c92a06b4b18b2fc1adeda70cee76f655e"},"bd2def86-f24e-57bd-87da-a211382907d1":{"article":"U961 ST7","material_id":"c8a1b915-d41b-5a99-92a5-ec43ebc12e18","name":"ЛДСП EGGER 18мм Чёрный графит U961 ST7","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U961 ST7.jpg","sha256":"6e20219e652c175ed3e71d2e07f4b68d55d0bcabe1ada2e2b4f6f6ffc862dd03"},"13cab15d-cdb9-5fd2-b5ac-59e86f196595":{"article":"U963 ST9","material_id":"3a1f8725-3a21-55dd-8b53-d0794a215c11","name":"ЛДСП EGGER 18мм Диамант серый  U963 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U963 ST9.jpg","sha256":"1146721397aa333550bb096b8d5ff2194db3ad23cff168bca7083c0ec9e139e5"},"39dd3649-49fe-52de-b9ca-d9e9252b9eb5":{"article":"U963 ST9  (16)","material_id":"cd563940-24e9-5e55-a6e2-6b33d0dc3ec1","name":"ЛДСП EGGER 16мм Диамант серый  U963 ST9","thickness":16,"length":2800,"width":2070,"relative_path":"EGGER\\U963 ST9.jpg","sha256":"1146721397aa333550bb096b8d5ff2194db3ad23cff168bca7083c0ec9e139e5","expected_size_bytes":38953},"9bc2697c-c52f-5f27-8d21-8287a03e2bf7":{"article":"U968 ST9","material_id":"127c8666-a82f-5cbc-80b2-46ba9d343a69","name":"ЛДСП EGGER 18мм Серый уголь  U968 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U968 ST9.png","sha256":"d630841d0c8996d71e5cbee781ff63eb6315e3050c2ac426f6638f6f07632446"},"aa3103e3-935a-579b-927e-199b624388b9":{"article":"U999 ST19","material_id":"6195d0c6-66be-5df6-8424-9daec7b36a78","name":"ЛДСП EGGER 18мм Чёрный  U999 ST19","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U999 ST19.png","sha256":"03593a64348240d9d4ac1cc9c7a53707d95d25efe1ec03f8ba1d120c85ef8eed"},"4210e6a7-949c-5668-9f29-145eb09efb31":{"article":"U999 ST7","material_id":"36ed7440-9386-5b9d-be59-258930b79475","name":"ЛДСП EGGER 18мм Чёрный U999 ST7","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U999 ST7.jpg","sha256":"36ec3671d8ae3cbd498da8b5870412cc20c85c02ce945bffdaf4ced1e86e06b4"},"fb304f53-d330-5fc5-9bd3-0a3fc64ea5ef":{"article":"W1200 ST9","material_id":"e06c8346-ed83-5364-bffa-3c441a971a13","name":"ЛДСП EGGER 18мм Фарфор белый W1200 ST9","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\W1200 ST9.jpg","sha256":"4caa460f93a56aec38b91ccc0e66e1fafbe71ee51218906d17dc17f5b5e04404"},"7a5aba5a-e2d5-515e-9fa6-17cbd3d6c747":{"article":"W960 SM (LT_16mm)","material_id":"fdf580b0-03b3-5fa5-a7ca-cfc85a45c7b0","name":"EGGER 16 mm balta klasikinė medžio drožlių plokštė W960 SM","thickness":16,"length":2800,"width":2070,"relative_path":"EGGER\\W960 SM.jpg","sha256":"88de29437cfc35307a7a82811161b8622809dc9360bb3f1998dd75fcabf28d9a","expected_size_bytes":45197},"be548b32-a7c9-53fb-a26c-0050c8192fd1":{"article":"W960 SM 16мм","material_id":"a9ea1594-05fb-5e98-b79b-70b26fdc9ee1","name":"ЛДСП EGGER 16мм Белый классический  W960 SM (Влагостойкий)","thickness":16,"length":2800,"width":2070,"relative_path":"EGGER\\W960 SM.jpg","sha256":"88de29437cfc35307a7a82811161b8622809dc9360bb3f1998dd75fcabf28d9a","expected_size_bytes":45197},"88ae31d9-0930-545d-923b-4ef1f6a8fc73":{"article":"W980 SM","material_id":"a4387906-229c-5143-9af4-b16f244abf06","name":"ЛДСП EGGER 18мм Платиновый белый  W980 SM","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\W980 SM.png","sha256":"f267e359a7d914427cc21af2ffd8da2862826c84d1dda3e0dd7ed29d75548a99"},"3f00d8aa-98c9-525d-9c96-0d19d50dc82f":{"article":"Н3331 ST10","material_id":"7e8b98f3-d205-5934-9c99-dc56f838cc27","name":"ЛДСП EGGER 18мм Дуб Небраска Натуральный  Н3331 ST10","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\Н3331 ST10.jpg","sha256":"522c66f820e521993663704cbaebae39706ab2d43357ea4ff85f0b4016933068"},"2c39a704-54bb-50f1-b2e4-5652c7e1c2ff":{"article":"LNEDS18D.300.W01","material_id":"550af8e7-17f6-529f-bc98-2944fa3b6ee0","name":"ЛДСП EXTRAVERT 18мм D.300.W01 Орех Ставропольский ванильный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.300.W01.jpg","sha256":"314d1ac51c7e7f54af768209eba18ce933a7692e02fda6b494919daa14b49faf"},"7ed4bf28-50c1-5760-912b-ac957e916fd0":{"article":"LNEDS18D.301.W04","material_id":"5e69cc73-e756-5458-80b7-f990e5bd3376","name":"ЛДСП EXTRAVERT 18мм D.301.W04 Дуб Уральский ячменный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.301.W04.jpg","sha256":"b4364c9b4e8b6ab4a4dc7f31d43317bbf9cfc784584079942f9b060d504bb9ee"},"7e999337-1de6-5a14-9245-6676a638225f":{"article":"LNEDS18D.302.W04","material_id":"13843170-15b4-5dc3-b5b5-8c8d1c8a8d2b","name":"ЛДСП EXTRAVERT 18мм D.302.W04 Дуб Уральский какао","thickness":18,"length":2800,"width":2070,"relative_path":"D.302 W04.png","sha256":"5b0b13fecb9953a02a83adc3d6af9e12229f8c6df3bccb2c3a0b364a13aff39b"},"5d3053cc-a415-551c-af0b-1cee0b97a60e":{"article":"LNEDS18D.303.W04","material_id":"23284c17-18fa-57eb-84e8-0c2be3b6874e","name":"ЛДСП EXTRAVERT 18мм D.303.W04 Дуб Астраханский белёный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.303.W04.jpg","sha256":"ff0acf3559d90d87f4849dab843aabedb6d4fe091c715248a179bafed52558ce"},"d79d958f-618f-52fd-bf81-609396513dc0":{"article":"LNEDS18D.304.W04","material_id":"35f7658a-5767-5076-824b-29554cc38b03","name":"ЛДСП EXTRAVERT 18мм D.304.W04 Дуб Астраханский ржаной","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.304.W04.jpg","sha256":"0e818c01c7c99702d14ca2c508ec27751eeb050335840b80f403053e16403c53"},"0f9f9d1e-7820-5a2a-9faa-78a7e2563056":{"article":"LNEDS18D.305.W01","material_id":"640ae735-a72d-5391-b526-f6a9994ff389","name":"ЛДСП EXTRAVERT 18мм D.305.W01 Ясень Тверской льняной","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.305.W01.jpg","sha256":"a186ce6878bff9416f42f3122127717557ff38d7cbb36341643d78ca7ded44c1"},"56c94102-f6c8-525f-98c9-dcfdc29d04e0":{"article":"LNEDS18D.306.W01","material_id":"3765c4c8-734f-5565-8fd8-f1eac8ec969b","name":"ЛДСП EXTRAVERT 18мм D.306.W01 Ясень Тверской ржаной","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.306.W01.jpg","sha256":"5f596a043b33982bf13a5555c0ce6b4d54f7926b4192bdb2de6cd0744d8aeef2"},"0d965701-072b-564d-ac3b-0ca7f4f631d3":{"article":"LNEDS18D.307.W01","material_id":"d8cb8795-bed4-53e5-ba98-1f41fce1ae4e","name":"ЛДСП EXTRAVERT 18мм D.307.W01 Орех Ставропольский дымчатый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.307.W01.jpg","sha256":"fd9374220abb0b3072693ecb7203e038dc5dbd619a656a99d3e09c50480e802b"},"54365aea-5d2a-509a-b66e-59eb4f56ddbd":{"article":"LNEDS18D.308.W04","material_id":"d61dd17f-2ccc-5b15-9cb3-b1e9c32d8960","name":"ЛДСП EXTRAVERT 18мм D.308.W04 Дуб Ладожский ржаной","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.308.W04.jpg","sha256":"4667d275479892b205dd7a64dd872804fd4e28daed731f1185667d4f46f1b120"},"6000e8c4-7ac2-5a31-bc13-4cb1503e56db":{"article":"LNEDS18D.309.S01","material_id":"f107e029-d85c-5f7e-9e14-700ba0f414cf","name":"ЛДСП EXTRAVERT 18мм  Дуб Елецкий гречишный D.309.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.309.S01.jpg","sha256":"2e582bfe607c1ed0255cc89b46435d8441f130dd05239059b6da386140aa5b6f"},"db6a3943-271d-58ea-8844-60fb7d0e245b":{"article":"LNEDS18D.310.S01","material_id":"1eb3532a-e103-5c44-8087-8a09413610f4","name":"ЛДСП EXTRAVERT 18мм  Бук Калининградский гречишный D.310.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.310.S01.jpg","sha256":"09626aeb8d8e69cf6c332e89005d9d753312e961028541abbb0dcc5080f5fc4f"},"c8875af9-f4f8-51fa-9612-52bfdeeaf72e":{"article":"LNEDS18D.311.W01","material_id":"f43799cf-fec8-5bf8-868a-c8a58cf3b7d7","name":"ЛДСП EXTRAVERT 18мм D.311.W01 Вяз Ирбитский дымчатый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.311.W01.jpg","sha256":"e984c6cf8407ab390a191932b639a618d404e2042b32b8fce5838c86ea598221"},"e80246f1-f411-59f1-9dba-fbec225048af":{"article":"LNEDS18D.312.W01","material_id":"875332ee-9623-5730-b6dd-5bc7e87275de","name":"ЛДСП EXTRAVERT 18мм D.312.W01 Лиственница Байкальская пшеничная","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.312.W01.jpg","sha256":"6119c6744f1d997e9e9ba953ba92291d1a2fb55561ab994220d890a6f4b5f5ea"},"3117ca89-b64c-5a69-83a3-2f9d945d66dd":{"article":"LNEDS18D.313.S01","material_id":"a5eefb74-4455-5bd2-b5d2-b26dec1bc0ea","name":"ЛДСП EXTRAVERT 18мм Каштан Черноморский мокко  D.313.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.313.S01.jpg","sha256":"af8e7ca03f51629a8b817db0390f5e0759f115d586663e3d1bd08a242fff0d48"},"130a89fa-0b99-5be4-8a17-409e21c3c518":{"article":"LNEDS18D.314.W01","material_id":"6ce8cd7d-6a3e-5d3b-a9a3-bf136ae03f00","name":"ЛДСП EXTRAVERT 18мм D.314.W01 Каштан Адыгейский пшеничный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.314.W01.jpg","sha256":"c8af38337ccb5e5287b654dcde0b59dfb6ca782e3641ef3fcd69db8e103bf86c"},"66ebad9c-ddda-5ccb-adaf-a9b6e2e16468":{"article":"LNEDS18D.315.S01","material_id":"8f728239-fb30-5902-8d29-3603bb784268","name":"ЛДСП EXTRAVERT 18мм  Каштан Краснодарский гречишный D.315.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.315.S01.jpg","sha256":"a557847b1ccccf6b1c56dd75d5a88dd34aa6a4116d67d0eba76f5a14e7e52101"},"db442f22-b944-513e-8078-d9e9703d6e38":{"article":"LNEDS18D.316.W01","material_id":"be963712-3a8b-561e-a246-ca513c299f74","name":"ЛДСП EXTRAVERT 18мм D.316.W01 Дуб Владикавказский пшеничный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.316.W01.jpg","sha256":"4a8464b23858c9ba866c9615cd2d6f6f93a071cffdf201f013033c9697789121"},"4959d5b7-2a55-58e5-8297-7f632259cfc0":{"article":"LNEDS18D.317.S01","material_id":"04a4b1a7-5999-5f84-98f6-0d5bf9f5a0a4","name":"ЛДСП EXTRAVERT 18мм  Дуб Елецкий пшеничный D.317.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.317.S01.jpg","sha256":"db62b44ec2c612332939196df88b4014959bc0d59fb4e928fee327c53e87b20e"},"b331493e-1933-5910-8bc4-6df7130dfd4d":{"article":"LNEDS18D.318.S01","material_id":"691894ce-ab8b-5290-be43-8a468fdd52b0","name":"ЛДСП EXTRAVERT 18мм D.318.S01 Дуб Печорский ячменный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.318.S01.jpg","sha256":"c8aa4da429e05070468527b47a2831a534a1718554bdf7a46d5b5a2e8f106efe"},"5df1e6ee-d105-5d98-ac80-2ec6d31c0101":{"article":"LNEDS18D.321.S01","material_id":"ac4ef947-3cbd-5ba8-8a55-0b53207e0380","name":"ЛДСП EXTRAVERT 18мм  Бук  Калининградский мокко D.321.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.321.S01.jpg","sha256":"e784ae0f15d3c58e2b9d758ae0501b36311a883448a8497e76753ffba6a2a5d7"},"51c76095-891a-557b-99ee-1e1db3330494":{"article":"LNEDS18D.332.W01","material_id":"e1d904d3-3f1d-5a4b-903b-e7541afa755b","name":"ЛДСП EXTRAVERT 18мм D.332.W01 Сосна Выборгская глиняная","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.332.W01.jpg","sha256":"e84a5a6374b401fd6bd041327d13f108bea4e79e7168f76b12c631e3244ece56"},"5525860d-fe0d-56f8-87fc-92216ab91217":{"article":"LNEDS18D.333.S01","material_id":"a955c273-2b5c-573e-98b0-9638d0403c8a","name":"ЛДСП EXTRAVERT 18мм  Яблоня Кубанская снежная D.333.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.333.S01.jpg","sha256":"fc9d478b251ece1b4ecb4f40e94d833d35474846f9c9bb838e361fc22d307c5b"},"3eef69b7-9a63-5f2d-b59f-408bd918d919":{"article":"LNEDS18D.339.F02","material_id":"b5b934b0-e556-5932-8484-0d627b73be2b","name":"ЛДСП EXTRAVERT 18мм D.339.F02 Сосна Мурманская снежная","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.339.F02.jpg","sha256":"b525524ddb435cdd22291662494b173d6dff352db78d19c49ba837cb2d7da951"},"9c00d861-e9d3-57f7-8641-6070e88ff54e":{"article":"LNEDS18D.340.S01","material_id":"28eb67c5-fe65-51cf-b890-652a02cf9264","name":"ЛДСП EXTRAVERT 18мм  Магнолия Курильская ванильная D.340.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.340.S01.jpg","sha256":"7ca240d76cf1bf0c5209fd01a6341f76f0f89cb4452b9299a3e586a6a3a5deb2"},"79660700-7236-5b20-904a-17835f94bf8e":{"article":"LNEDS18D.341.W01","material_id":"12b8e72c-634e-54a9-8070-c138d9ee3579","name":"ЛДСП EXTRAVERT 18мм D.341.W01 Дуб Коломенский молочный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.341.W01.jpg","sha256":"128d1059f337ab081f315de8528d5600ac6094d0b80ec0ae09cf14034ea0c7b4"},"aed18b43-c8cd-54b3-9e81-4f24b5205233":{"article":"LNEDS18D.343.W04","material_id":"55362a37-a164-57ef-a919-0217b9625480","name":"ЛДСП EXTRAVERT 18мм D.343.W04 Дуб Суздальский молочный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.343.W04.jpg","sha256":"2337da575abb18896fe496d959d8df135f2707e26c3eb040e7003f1371f7112c"},"da5e0288-aa53-5ea0-a01d-b8018a7f63e2":{"article":"LNEDS18D.348.W04","material_id":"5e9549e1-765d-519a-a15e-e10189872069","name":"ЛДСП EXTRAVERT 18мм D.348.W04 Дуб Никольский белёный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.348.W04.jpg","sha256":"2c66e51aa1c3259fd809d7f6b83fecfe3e2a399ab1bebb6b0be70b66d6f6ac69"},"c3f5dbe5-e3fa-54c5-ab99-e6892fd24313":{"article":"LNEDS18D.349.W01","material_id":"e066b29c-d0c4-5e31-bc80-836499fd533f","name":"ЛДСП EXTRAVERT 18мм D.349.W01 Тик Белогорский дымчатый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.349.W01.jpg","sha256":"a7e8b78039a650ac0c7c6bec5c120bb0a27ae1a346607dbd00d91641239ba1c6"},"83189e7e-3f7e-5ba1-8252-a46cde2ea6d4":{"article":"LNEDS18D.401.F02","material_id":"d35abb19-2a74-5064-9d71-476d824f0b45","name":"ЛДСП EXTRAVERT 18мм D.401.F02 Орех Ростовский платиновый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.401.F02.jpg","sha256":"4baf2857d30ba4a432be8e9f529160ae0003c550159534d9dab301be75e60b05"},"ea8a82eb-97a1-5bc0-8fd0-c5bdcfcfe966":{"article":"LNEDS18D.402.W01","material_id":"7f480822-f9d1-5ac6-b250-6d59e1b6295c","name":"ЛДСП EXTRAVERT 18мм D.402.W01 Кедр Енисейский дымчатый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.402.W01.jpg","sha256":"f6c7475adbf10dd21ab45df8adb20360bf2a8f6e97f4e635a331d49c0933bd23"},"374bdabe-3a93-52ff-97e1-edfddf4afc5c":{"article":"LNEDS18D.403.S01","material_id":"f9eb1b8c-94e1-5335-a6f0-e8db8919b08c","name":"ЛДСП EXTRAVERT 18мм  Дуб Елецкий дымчатый D.403.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.403.S01.jpg","sha256":"ea00bdfc02095f2f3f79e58d0d548af024bc737141ad24ce688d75b514fb28a8"},"37bbe845-32a0-5526-a019-0bc9cd84c346":{"article":"LNEDS18D.408.W04","material_id":"ba6cbb3a-0afa-5980-b2c1-c190c5fb85fe","name":"ЛДСП EXTRAVERT 18мм D.408.W04 Дуб Муромский какао","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.408.W04.jpg","sha256":"95fcfbd2e19f52e97f1450f3ccb4a5332a9a02397f47abb42bb43969e7f8a2fd"},"9ed7137f-6e46-52ab-9ad8-04c00f2f955f":{"article":"LNEDS18D.409.W04","material_id":"d2ed331c-282b-5e3e-bbf5-d419f49a6e93","name":"ЛДСП EXTRAVERT 18мм D.409.W04 Дуб Подмосковный снежный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.409.W04.jpg","sha256":"073d9facc1dc876909e60faa42c11b7ea7ae85812df783a0db4e579687c4baf5"},"289364e2-ec19-5f35-a724-6d4be0459a4a":{"article":"LNEDS18D.433.W01","material_id":"8ef20580-8354-5a9d-b199-a7919fe3020e","name":"ЛДСП EXTRAVERT 18мм D.433.W01 Сосна Выборгская ванильная","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.433.W01.jpg","sha256":"ee3e7b1e818e8686504e457fef4dc82b1c02198be6a8dfd5dd13a97442939fc2"},"e9591a53-1136-5faf-b2ae-65b2e32a80fd":{"article":"LNEDS18D.500.S01","material_id":"1d902139-b9fb-5ed5-94be-ef3fd524afe3","name":"ЛДСП EXTRAVERT 18мм D.500.S01 Орех Ростовский гречишный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.500.S01.jpg","sha256":"7ae3d9610ebf9cf3a14e088e967c05957b9a6026a3b1ff3a936533d25703b18e"},"e198e2a4-ce3c-510d-9436-82a56a2d9350":{"article":"LNEDS18D.501.F02","material_id":"a960034c-bfb2-517c-992a-837b8fa09202","name":"ЛДСП EXTRAVERT 18мм D.501.F02 Дуб Волгоградский лакричный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.501.F02.jpg","sha256":"22c0badddbd40946ec16f3d82707f2ca60274eb8e39fd17fa69abe6daa12add9"},"235e2dfd-845e-5208-8c61-5b10d925ab39":{"article":"LNEDS18D.502.W01","material_id":"6022d57f-752f-5cd4-a8f0-2faa34a6b711","name":"ЛДСП EXTRAVERT 18мм D.502.W01 Ясень Тверской лакричный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.502.W01.jpg","sha256":"769e549284b8436694f0ac0fca3683163e559c50d3b062d92829c55930301156"},"fa63b83f-61cc-5c53-9549-10d0b1121661":{"article":"LNEDS18D.503.F02","material_id":"64686028-2cbc-5354-95f0-ef6506231c9b","name":"ЛДСП EXTRAVERT 18мм D.503.F02 Ель Дагестанская шоколадная","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.503.F02.jpg","sha256":"6c07e6e6070ee3a440091c3c021039c381b38831032cb1b94842374b47d6db84"},"28d10c7f-27ca-52e6-b24e-195d7bffa53c":{"article":"LNEDS18D.504.S01","material_id":"f074af59-aade-5dec-bf64-fc279967498a","name":"ЛДСП EXTRAVERT 18мм  Каштан Черноморский шоколадный D.504.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.504.S01.jpg","sha256":"59f293d667cb96b1161caf03efa39bdd2d78c68944b9b75c2a6c31cd07981746"},"c119952f-4063-57ff-9e63-f6ba3b7e51ce":{"article":"LNEDS18D.505.W01","material_id":"bef04230-9231-5b6d-ba2d-8e9568f95a6b","name":"ЛДСП EXTRAVERT 18мм D.505.W01 Каштан Поволжский шоколадный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.505.W01.jpg","sha256":"daea603612b6dcc3eab4be12396a97fb50ae2f88a274018e60c24e1fda9e4a3a"},"aede32ef-b5a0-532d-af11-74e7e9e406ea":{"article":"LNEDS18D.506.W04","material_id":"55f98067-1ad2-5f5d-bf84-2e94b82265e4","name":"ЛДСП EXTRAVERT 18мм D.506.W04 Дуб Старооскольский гречишный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.506.W04.jpg","sha256":"29ca04f53a5ecb55c6300b4a09797afdc7a6d3189a3840e0e8388ab2d475ad9b"},"df5df864-67eb-564e-9d65-29b091f6ae43":{"article":"LNEDS18D.507.S01","material_id":"6e01c2bb-f423-52d2-a0e5-3d000b25e1c7","name":"ЛДСП EXTRAVERT 18мм D.507.S01 Орех Светлоградский какао","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.507.S01.jpg","sha256":"761e99ebade02a33b48cd4d523b888c64eac9538c9d7d79feb066129ce0d974e"},"c1443777-b3fc-5938-9237-50cc1f4a58ed":{"article":"LNEDS18D.512.W04","material_id":"9a6fc656-932b-59e6-b0a8-fce773a8c974","name":"ЛДСП EXTRAVERT 18мм D.512.W04 Дуб Казанский глиняный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.512.W04.jpg","sha256":"1ca0867a54b60bf30bd8f6e0f52d1fd5f907ebe5c283419829c27b3eb535ff23"},"be5fd576-319a-5ff3-a61d-046135f42938":{"article":"LNEDS18D.513.S01","material_id":"450b50b0-5a8e-5eb4-adfc-b34838f13cf8","name":"ЛДСП EXTRAVERT 18мм D.513.S01 Дуб Печорский кофейный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.513.S01.jpg","sha256":"9c5db62216e12a87fb5f40af9f1ec7fde35f6762ddc1f7ed8a96754361dfa2a2"},"d845c508-ad39-5466-b461-49ae9d002ee0":{"article":"LNEDS18D.514.W04","material_id":"7a1b1f43-b4ca-5a65-8644-2b49927ee6fe","name":"ЛДСП EXTRAVERT 18мм  Дуб Владимирский ржаной D.514.W04","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.514.W04.jpg","sha256":"9b07d6fc520008b09c993f1ac4d1101da81f02ed68b616a9092f19f71de3bbda"},"38387eb1-83c5-5bfa-814c-6c1cfed09318":{"article":"LNEDS18D.516.W04","material_id":"9dc2fc95-c672-5758-9c82-f7b482a30d49","name":"ЛДСП EXTRAVERT 18мм  Дуб Савинский шоколадный D.516.W04","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.516.W04.jpg","sha256":"a47fcdd88a2398555abc3031a295b418777b5419dc89e59dd956a7b932b71dc0"},"5ac92545-36d9-558e-8db2-1a9b220dc85c":{"article":"LNEDS18D.517.W04","material_id":"4b012089-dae6-57ab-85b6-131ceab68f55","name":"ЛДСП EXTRAVERT 18мм D.517.W04 Дуб Муромский глиняный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.517.W04.jpg","sha256":"6813fb0ad8ec3a1f0ea0238adb19334fefa9cae8b4d75e53eee3fe9d380c2edd"},"3998210c-508d-5015-992e-dbec814f5b60":{"article":"LNEDS18D.519.S01","material_id":"781af886-8a2f-59e6-bda2-6dfe5584c1b2","name":"ЛДСП EXTRAVERT 18мм  Орех Ростовский глиняный D.519.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.519.S01.jpg","sha256":"824b3103b5f73e57016802d4f4889e373ba707601deacf01859d94cd71c8b2c0"},"72014ea3-fe86-518b-8c58-a0e2cab0239b":{"article":"LNEDS18D.520.W04","material_id":"2b339e8f-bac6-58f2-9f3e-c16713519de9","name":"ЛДСП EXTRAVERT 18мм D.520.W04 Дуб Уральский гречишный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.520.W04.jpg","sha256":"e9745e62ae18bd7147751bb1c9e3f51f25f4dba222de277de6b51f77fa4c6fb5"},"d841353d-ef70-53e8-9b5e-50e40ffb8642":{"article":"LNEDS18D.522.W04","material_id":"5a6334bc-e0ff-5f82-b4a2-c5d9277ac6ee","name":"ЛДСП EXTRAVERT 18мм D.522.W04 Дуб Орский никелевый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.522.W04.jpg","sha256":"bab282d5dd096e08bc5d99c6eb83ee3a63b70c86f7b4933480669afc8ea0667a"},"7181e2fb-9ebb-5ea6-a67d-a0934c631cbf":{"article":"LNEDS18D.523.W01","material_id":"4a7025b9-e0b5-5137-97a4-270c37735190","name":"ЛДСП EXTRAVERT 18мм D.523.W01 Каштан Поволжский глиняный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.523.W01.jpg","sha256":"bc34861289f097d8b61e7a1fe3c1ffe73a2e44c0fba96f05cba6578a25a5cbfa"},"be004dad-3a92-54d4-9d1b-674ca119f5e7":{"article":"LNEDS18D.524.S01","material_id":"268e4143-05cd-5f62-a0dd-fd03ac0a3774","name":"ЛДСП EXTRAVERT 18мм  Орех Ставропольский какао D.524.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.524.S01.jpg","sha256":"2023e9d6dcef310eedb78eb60c3b7648806464624d256b07732a67404eb1b9ec"},"66704815-7cd3-54b5-9afa-efd2bfebeb7b":{"article":"LNEDS18F.323.T01","material_id":"2e318acd-f1d5-5602-9ec2-72a9a64c0983","name":"ЛДСП EXTRAVERT 18мм F.323.T01 Мережка Московская льняная","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.323.T01.jpg","sha256":"e732de9169ef2c519bfc834fd6d45beee82e93eba2122aa1ae5817d3c78231f3"},"517496b9-4cd5-53e8-b207-49a782ecfd83":{"article":"LNEDS18F.324.T01","material_id":"111ecc54-eaea-5966-af8d-5394fb39c99d","name":"ЛДСП EXTRAVERT 18мм F.324.T01 Лён Тверской молочный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.324.T01.jpg","sha256":"467b09397f1a975cdb92ed2cac88e2df8bc8bcea734d65688c4cae4a9ec5b6e2"},"b1dc8143-1579-5882-b6e8-d8509ac33268":{"article":"LNEDS18F.336.M01","material_id":"6c1f32f5-7831-5f27-aa6f-341beb32b4b6","name":"ЛДСП EXTRAVERT 18мм F.336.M01 Латунь Барнаульская сатинированная","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.336.M01.jpg","sha256":"a294ca151fb6b62bb218e8b452dd38bede2d112b8f26cab2679d8ba37f045e81"},"2026a504-69a8-5779-bbc5-b56d8fbfc5c0":{"article":"LNEDS18F.337.S02","material_id":"8652060a-2223-5544-9cac-c289892c49f3","name":"ЛДСП EXTRAVERT 18мм F.337.S02 Монисто Марийское бронзовое","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.337.S02.jpg","sha256":"5893657ceb1df562d02baabb04398f145574cef7c9b75e09dd8b5e8cdf258bcd","expected_size_bytes":5754411},"ecac0bcd-39e1-521f-b95b-c59de574e806":{"article":"LNEDS18F.345.F02","material_id":"f654ef6b-a112-5a5f-89fd-ffea3ce4994e","name":"ЛДСП EXTRAVERT 18мм F.345.F02 Кварц Петрозаводский дымчатый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Кварц Петрозаводский дымчатый F.345.F02.jpg","sha256":"c78be591af15cf41b78cc72d1f4d8a5751ed3f2e90743f135f69714b1a1c35bd"},"61355136-8c25-5c5e-b912-51969df1a258":{"article":"LNEDS18F.346.M01","material_id":"f8830339-3ede-5c65-8547-df8e8ef3ced3","name":"ЛДСП EXTRAVERT 18мм F.346.M01 Золото Амурское белое","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.346.M01.jpg","sha256":"3870f07350540dc921f9c435840a2e0364828e7a68da3e7fc41691ec71996e24"},"953ed3aa-8ef5-511f-81ad-7620249b72e1":{"article":"LNEDS18F.347.M01","material_id":"3bf1f28f-282c-56c1-a1ba-ad96af98cc02","name":"ЛДСП EXTRAVERT 18мм F.347.M01 Золото Амурское розовое","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.347.M01.jpg","sha256":"d35f4bb9ddc5ea1edcbd577af54976eccbd72df87f33e5e7604e6ac3bd28cdcb"},"d3de4814-f032-5ac3-a4af-0bdb4b72eede":{"article":"LNEDS18F.400.M01","material_id":"e3775633-4cd4-5c55-b0c1-7bfcfa178e46","name":"ЛДСП EXTRAVERT 18мм F.400.M01 Серебро Чукотское черное","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.400.M01.jpg","sha256":"54d81582c8c29f75a02442b2316dd824bc03aaa9755a39ed240250e9cb25fdc8"},"08cb8609-d396-5edd-bc49-b628bb165cae":{"article":"LNEDS18F.404.T01","material_id":"419669cc-f026-5eec-8853-ee39d5578ca1","name":"ЛДСП EXTRAVERT 18мм F.404.T01 Лён Тверской серый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.404.T01.jpg","sha256":"39325042e4482d249aa2329326184aaf6c079db52c127b55856e9192f9d7af51"},"a8f0c31e-947a-5795-bdec-35a634f13a77":{"article":"LNEDS18F.405.M01","material_id":"9a0133c2-e410-5a3b-897d-6e6642d29438","name":"ЛДСП EXTRAVERT 18мм F.405.M01 Серебро Чукотское дымчатое","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.405.M01.jpg","sha256":"28b8a57db0bc6fb520cde0fd113f29aaeb77fd4601dcea76eaaf41dc428a7950"},"370df1e1-7237-58dc-9560-4c597d1e34d1":{"article":"LNEDS18F.406.F02","material_id":"40bd7885-c7cc-50df-8c8b-b4cde63985ac","name":"ЛДСП EXTRAVERT 18мм F.406.F02 Бетон Норильский угольный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.406.F02.jpg","sha256":"b87afdfc989f076a2c70878427be991c8cab3ed6b63fbdf573b8c42dda53c0a8"},"ef395fde-810a-53b4-920b-cd17f591e6f1":{"article":"LNEDS18F.410.F02","material_id":"84d3d5ef-f4df-525f-9bd6-61351232b821","name":"ЛДСП EXTRAVERT 18мм F.410.F02 Известняк Ленинградский дымчатый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.410.F02.jpg","sha256":"4986dc4a258f30efc27d37c224a9bc01aae4e9a89df5fe128fd450501fa66f99"},"bf0a5205-0278-5261-b1fb-49ff80d0ad2f":{"article":"LNEDS18F.412.F02","material_id":"11a80a97-075b-534a-b56c-ceef3378eeef","name":"ЛДСП EXTRAVERT 18мм F.412.F02 Алебастр Павловский серебристый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.412.F02.jpg","sha256":"3e0e6ecc1b8289d639dfe0abf46dff9ab0b1d5245caf7ea356ac9055e5895d25"},"8c053a1b-269a-57dc-93d2-ac36d9865bc9":{"article":"LNEDS18F.413.F01","material_id":"135401ef-8e8c-546a-bc57-fc12b7388f8c","name":"ЛДСП EXTRAVERT 18мм F.413.F01 Сплав Белгородский светлый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.413.F01.jpg","sha256":"01883091a612ed3055f6fee0d7c450ad8ee7125cab0c845eb176ad75ae52f687"},"e2de0f1c-3731-5359-882c-59dfb44d1151":{"article":"LNEDS18F.414.F01","material_id":"25441258-ee05-5c67-95f8-532512e03ccf","name":"ЛДСП EXTRAVERT 18мм F.414.F01 Сплав Белгородский темный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.414.F01.jpg","sha256":"ed28afb044e8870376f744a5c64ddc75420ea7ddbd194e2816b45c46ede86cbe"},"0ea60dbe-ea97-5d74-aae2-71206f8db83b":{"article":"LNEDS18F.416.F02","material_id":"30667013-7660-5afa-b4a3-a398005762d6","name":"ЛДСП EXTRAVERT 18мм F.416.F02 Сланец Алтайский снежный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.416.F02.jpg","sha256":"a152e6af5fc0dd0249854c246f73ec979cbc10cfc87adea7c01be056a6190984"},"ea72bdd4-3883-5c68-9e3b-fe07e770bfd4":{"article":"LNEDS18F.417.F02","material_id":"99e8ce66-ca33-5d83-b721-df0314f1e11d","name":"ЛДСП EXTRAVERT 18мм F.417.F02 Сланец Алтайский смоляной","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.417.F02.jpg","sha256":"a8612acec731294fb5ada090955d5dd1bb4d11283db767d88f9d7f5d4c9861c7"},"aab0cff8-a03d-51aa-8f79-874523fe4b6a":{"article":"LNEDS18F.434.F01","material_id":"72da6d14-c00a-5e11-8ebd-e90a80fe2ebb","name":"ЛДСП EXTRAVERT 18мм F.434.F01 Цемент Вятский туманный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.434.F01.jpg","sha256":"0aa23c9c59f6973dac5647b8da3153a8790101da800f5df2e8fff28845c1b036"},"d285eb88-35fb-51c4-a8c7-25ae7c9441c0":{"article":"LNEDS18M.100.S01","material_id":"76d62f16-03c8-56bb-b5f9-0ab29cacdf66","name":"ЛДСП EXTRAVERT 18мм  Белый воздушный M.100.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.100.S01.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"bdc1aab4-3885-594b-829f-bfc721ad1063":{"article":"LNEDS18M.100.S02","material_id":"15baa619-4566-5a9e-b02d-bf80276b8572","name":"ЛДСП EXTRAVERT 18мм  Белый воздушный M.100.S02","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый воздушный M.100.S02.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"0a076343-c54c-5671-acb7-1495a6b50d74":{"article":"LNEDS18M.100.S03","material_id":"383bc528-354f-5069-8250-66c8047e5acf","name":"ЛДСП EXTRAVERT 18мм  Белый воздушный M.100.S03","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый воздушный M.100.S03.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"ca1a5064-a7bf-5964-8163-3ab9f084eff9":{"article":"LNEDS18M.101.S01","material_id":"8b1c8090-48b3-5b91-9a82-6d3a62745c34","name":"ЛДСП EXTRAVERT 18мм  Белый снежный M.101.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.101.S01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"59ff11ff-cf8d-5ccc-9584-28afe827453c":{"article":"LNEDS18M.101.S03","material_id":"b170a39e-f5ce-5d17-bbee-75c4117b3e13","name":"ЛДСП EXTRAVERT 18мм  Белый снежный M.101.S03","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.S03.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"f5559205-1895-544a-9dc6-a350692b1d19":{"article":"LNEDS18M.101.T01","material_id":"3fcd24a2-3f2e-5ca8-b21f-b0293f0e1619","name":"ЛДСП EXTRAVERT 18мм M.101.T01 Белый снежный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.T01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"28718eab-981a-50f1-92f9-dae417ca7faf":{"article":"LNEDS18M.101.W01","material_id":"bbb65824-4002-5795-8b70-c1514deea4b4","name":"ЛДСП EXTRAVERT 18мм M.101.W01 Белый снежный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.W01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"28411be9-8a31-5786-bbba-41214f07e4ec":{"article":"LNEDS18M.200.S01","material_id":"bea9e1d8-01de-5ed1-961c-a08e1e9c8f70","name":"ЛДСП EXTRAVERT 18мм M.200.S01 Голубой пыльный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Голубой пыльный M.200.S01.jpg","sha256":"69a715fac0d9d0bda52ac212cfe5a8af5595e87efc815a92c94572d8e235fe57","expected_size_bytes":163437},"105545ff-bc28-5fb9-8d72-d1132b2c1a63":{"article":"LNEDS18M.201.S01","material_id":"ead2b1ab-615c-5c4f-bd5a-5f016941f73d","name":"ЛДСП EXTRAVERT 18мм  Синий скалистый M.201.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий скалистый M.201.S01.jpg","sha256":"75f101722a336cf876205e76b21dc5ebf3947a54c87ea3a27b759332d0f06378","expected_size_bytes":163437},"93e6e578-4edb-5b59-a8f9-48fc085a440d":{"article":"LNEDS18M.202.S01","material_id":"7d8e3452-18da-5a3f-b2c8-d7d2d6cf9a39","name":"ЛДСП EXTRAVERT 18мм M.202.S01 Фиолетовый небесный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Фиолетовый небесный M.202.S01.jpg","sha256":"1244c7fe37334462d69670951a7714f99f9f5acf1c90594afc8c5a64a5bf2f0f","expected_size_bytes":269126},"69a4e874-c73e-555e-903a-9bc522fb1082":{"article":"LNEDS18M.203.S01","material_id":"d8163ec7-e9fc-5f5b-a58d-d5e43fc20666","name":"ЛДСП EXTRAVERT 18мм M.203.S01 Синий дымчатый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий дымчатый M.203.S01.jpg","sha256":"b04e22353572d30744abc3564cd5d8267fc7fbbb4427941637cc8a6182a28d21","expected_size_bytes":591620},"6a1e45e2-d7fe-58c1-9a00-cef3ced17bee":{"article":"LNEDS18M.204.S01","material_id":"12fcb147-468a-57de-97dd-522e985a9ba2","name":"ЛДСП EXTRAVERT 18мм M.204.S01 Синий пыльный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий пыльный M.204.S01.jpg","sha256":"91678cd88c19ba8056713fb8895650ef398c29e0e93a2a85c3082133954a9f8e","expected_size_bytes":24662},"a92dd404-eac1-5d5a-aaba-242d817205de":{"article":"LNEDS18M.205.S01","material_id":"bf14697c-bf61-5b64-9527-d9f864bdd6bf","name":"ЛДСП EXTRAVERT 18мм M.205.S01 Синий кобальтовый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий кобальтовый M.205.S01.jpg","sha256":"3a975bffc17a67b877e057f6e0e511d291009901aaf56807ebe593bba63eb5da","expected_size_bytes":7632},"a637b475-a381-584a-aced-5a0d19da599a":{"article":"LNEDS18M.206.S01","material_id":"742dd5f9-c8f7-5b81-b8a7-33fe7f62e20f","name":"ЛДСП EXTRAVERT 18мм M.206.S01 Синий смоговый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий смоговый M.206.S01.jpg","sha256":"b63809d789fa0247fd1ee6c2b89a3ba40fcf2ab335a1c04cec786eeadd895f11","expected_size_bytes":33310},"32b2f896-615a-5fe5-b8d3-8c471b9f8e48":{"article":"LNEDS18M.326.S01","material_id":"b7319ae8-5785-508d-9590-badf9bcf7a5f","name":"ЛДСП EXTRAVERT 18мм  Бежевый кашемировый M.326.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый кашемировый M.326.S01.jpg","sha256":"e837af9fc6a670035dd1aacb0f129dcdfb303cb0fd6bb158b0d987ba13b611a1","expected_size_bytes":163437},"e6b0e4da-653d-5530-a00b-d50f48748cf0":{"article":"LNEDS18M.326.T01","material_id":"07e7568a-a267-5a51-b952-41f9f0a5c9b1","name":"ЛДСП EXTRAVERT 18мм M.326.T01 Бежевый кашемировый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.326.T01.jpg","sha256":"e837af9fc6a670035dd1aacb0f129dcdfb303cb0fd6bb158b0d987ba13b611a1","expected_size_bytes":163437},"46948fb0-116b-542b-8bda-b5649ffb1e6b":{"article":"LNEDS18M.327.S01","material_id":"250bcdce-9564-5ce9-bff8-b5b4304796fe","name":"ЛДСП EXTRAVERT 18мм  Бежевый грозовой M.327.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый грозовой M.327.S01.jpg","sha256":"bde5947dd50f90e215257e2c86be4a03635c9bf2d7631cf9819dcbb7be253d9f","expected_size_bytes":163438},"cd07bbce-9b94-5d34-8b51-1cd2c95f2dd1":{"article":"LNEDS18M.328.S01","material_id":"6bc35402-2127-5bb8-9b90-2189462b61f0","name":"ЛДСП EXTRAVERT 18мм  Бежевый льняной M.328.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый льняной M.328.S01.jpg","sha256":"dad96c6f13e73173d226d76e11a6f9cc849923fe0908eb75bb1c3fac49e99885","expected_size_bytes":163437},"71281dbd-e90a-5088-b825-29c5badbfe53":{"article":"LNEDS18M.329.S01","material_id":"e58c26fe-d3b6-58ac-b9b4-76c576cde381","name":"ЛДСП EXTRAVERT 18мм  Бежевый зерно какао M.329.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый зерно какао M.329.S01.jpg","sha256":"f6a4a5d3ac1d1016063ac3c4a4aca61b46f9e3936dfbefcd5f4212631e0233e9","expected_size_bytes":163437},"4efdcaaf-3e82-5e8e-b967-538702ba48f9":{"article":"LNEDS18M.330.S01","material_id":"3f4fafb1-059b-555d-9d66-ca1b93f3b05c","name":"ЛДСП EXTRAVERT 18мм  Бежевый дымчатый M.330.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый дымчатый M.330.S01.jpg","sha256":"4bb02df8ac24f8a9cfeaab69b4aa808e3d4eff23750ceb45d49c7e033ff85ce8","expected_size_bytes":163437},"3ce5fbcb-c990-59cf-bb6a-6b68be1643e2":{"article":"LNEDS18M.334.S03","material_id":"f8578d67-ef66-52e0-9aba-1a3fc7efd462","name":"ЛДСП EXTRAVERT 18мм  Бежевый песчаный M.334.S03","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый песчаный M.334.S03.jpg","sha256":"4672d21c197bd7e48b4dc9beb34ed1582f9d97c7a96c34939ff39f991898ae1f","expected_size_bytes":9533},"f683b658-7750-562c-ba03-e9f9d9029b01":{"article":"LNEDS18M.335.S01","material_id":"542f3eb2-f5a4-53a6-b5c3-44823f0d69c8","name":"ЛДСП EXTRAVERT 18мм  Желтый лимонный M.335.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Желтый лимонный M.335.S01.jpg","sha256":"37ec9cb7d9f6cc61d4859ef2382a5ac062c7ab16f28197283bfe4fa9134c664a","expected_size_bytes":33417},"f16b93a4-f73d-5dae-aed5-a6114ff905c7":{"article":"LNEDS18M.338.S01","material_id":"c94724d4-7876-5297-b524-9fdb7cd83003","name":"ЛДСП EXTRAVERT 18мм M.338.S01 Бежевый кремовый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый кремовый M.338.S01.jpg","sha256":"20ff1d21d1d747891a9bf0e7a1a0bca4ff2d44ffbe6690524a0ae12ed4823816","expected_size_bytes":592696},"404f356d-97ca-546e-bd0d-9595af9d484e":{"article":"LNEDS18M.344.S01","material_id":"6570ef24-7de6-50cf-a311-2037424e5c7b","name":"ЛДСП EXTRAVERT 18мм M.344.S01 Желтый лаймовый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Желтый лаймовый M.344.S01.jpg","sha256":"136b35c3d772182470dccf8f7fbbf8b0d5eca99f27f74439f9b5c05ca8155675","expected_size_bytes":592966},"d5bde95c-3799-5d93-a1f4-3d09d2a18e12":{"article":"LNEDS18M.418.S01","material_id":"ee2630d7-d7c2-5c0b-946c-e0bfb5a6375a","name":"ЛДСП EXTRAVERT 18мм  Серый туманный M.418.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый туманный M.418.S01.jpg","sha256":"144e4cf288fddda1e122c482b497a92ab93f33c456f789d41a0f1a3c5a258cc1","expected_size_bytes":163436},"7412501c-37fa-5ff6-a6b7-dc85e3ca4441":{"article":"LNEDS18M.419.S01","material_id":"fad541b9-8b67-598d-9824-851fdf1a36df","name":"ЛДСП EXTRAVERT 18мм  Серый галечный M.419.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый галечный M.419.S01.jpg","sha256":"c7213c47a9c540ee6182f9d04a738316626980156ef72ec1654cc523d8134791","expected_size_bytes":163436},"89187946-f2c5-544e-9405-7a37e369e617":{"article":"LNEDS18M.420.S01","material_id":"5ba8fb33-b52a-5188-84b1-c3b03d4fcb8f","name":"ЛДСП EXTRAVERT 18мм Серый гранитный M.420.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый гранитный M.420.S01.jpg","sha256":"87e05aac5259f003795129e3109086908d4520c5511a61fae549302c5f4d3a11","expected_size_bytes":163436},"f1fc6291-9df7-59a8-9bba-0e539af20503":{"article":"LNEDS18M.421.S01","material_id":"0d906350-e6e9-527a-9eb4-6102c18cc201","name":"ЛДСП EXTRAVERT 18мм  Серый доломитовый M.421.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый доломитовый M.421.S01.jpg","sha256":"266a88014153a8337d76bd91f7b34f1f4f1ef06bbaf5229d585a77c00eff8f0c","expected_size_bytes":163436},"edb0b197-e846-5ec5-8fda-aa54e9b0a679":{"article":"LNEDS18M.422.S01","material_id":"f3841632-8c03-5f43-b4f6-81e20ecd0a6e","name":"ЛДСП EXTRAVERT 18мм M.422.S01 Серый сажевый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый сажевый M.422.S01.jpg","sha256":"dfa0fa1da8ea18a06c63e6baecfbd767d5cfab672acaf2bf07536d85ed0f488f","expected_size_bytes":163437},"e74d9207-51e7-547e-b7a3-880c796c5b68":{"article":"LNEDS18M.423.S01","material_id":"d0d30fd4-d6f4-52e6-a13a-979bfba1199e","name":"ЛДСП EXTRAVERT 18мм M.423.S01 Серый графитовый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый графитовый M.423.S01.jpg","sha256":"158232930e0a80819217c04b2590cd2b77d6979db3fec8dbd4823c87e101cde9","expected_size_bytes":163437},"f6003143-18f7-5e54-bc9d-62ceda9bb49e":{"article":"LNEDS18M.423.T01","material_id":"c01b4f61-ab76-593d-947f-29ce19151d24","name":"ЛДСП EXTRAVERT 18мм M.423.T01 Серый графитовый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый графитовый M.423.T01.jpg","sha256":"158232930e0a80819217c04b2590cd2b77d6979db3fec8dbd4823c87e101cde9","expected_size_bytes":163437},"90ec5e01-8743-5e69-87b8-71bcefbec721":{"article":"LNEDS18M.424.S01","material_id":"7de06931-66d9-5bb0-b23a-0bf6a43d78f2","name":"ЛДСП EXTRAVERT 18мм Серый пепельный M.424.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый пепельный M.424.S01.jpg","sha256":"6941153e7ebbdf894cbaf7dbfdc8799aa6f6c9156cd9913cf4b27eef0ebcd264","expected_size_bytes":163437},"d285bcd4-6d40-5e60-82ab-59a4cffee8c6":{"article":"LNEDS18M.425.S01","material_id":"b0108886-fbcc-5fd6-ad95-313be38bdeaf","name":"ЛДСП EXTRAVERT 18мм  Серый пасмурный M.425.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый пасмурный M.425.S01.jpg","sha256":"93edc3c1209806d1a9546a5e4fceb7bc0b8755c746dcf5cee316baf75bce9660","expected_size_bytes":163436},"b682305f-67ec-595f-b929-0b1af2c09407":{"article":"LNEDS18M.426.S01","material_id":"faf2e9ff-27c1-5476-affd-24ff6a0c9fbb","name":"ЛДСП EXTRAVERT 18мм  Серый сумеречный M.426.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый сумеречный M.426.S01.jpg","sha256":"fbbf49ccc45a832b1f00aceafabf2fa485135fe135c4deeb3b7b3f5327d89991","expected_size_bytes":163436},"e9c543e2-2482-519c-b403-bfd98cd3992e":{"article":"LNEDS18M.427.S01","material_id":"ac6bd973-d486-5b6a-b997-70c9b55633b3","name":"ЛДСП EXTRAVERT 18мм M.427.S01 Серый вулканический","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый вулканический песок M.427.S01.jpg","sha256":"710d9cbb4be881633aa65d2a573f0cbd636863fc3350ea0db91f0c8e08bd1375","expected_size_bytes":163436},"a78e5012-0d8e-54e4-83fb-e36145f595ef":{"article":"LNEDS18M.428.S01","material_id":"77830bd7-dcbb-5c84-b044-b9cb6456d9cf","name":"ЛДСП EXTRAVERT 18мм M.428.S01 Серый древесный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый древесный M.428.S01.jpg","sha256":"0450529df1f922e27dec6406cf9d5eff58cea1f30ab83638887d882f20f740bb","expected_size_bytes":163436},"4dbd6473-2962-58f7-a641-3fa400efd35f":{"article":"LNEDS18M.429.S01","material_id":"20f957a7-4d57-5504-8c4b-7faff10f6d2b","name":"ЛДСП EXTRAVERT 18мм M.429.S01 Серый кварцевый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый кварцевый M.429.S01.jpg","sha256":"99ecf973b2e32984efb026887516cfaa7ac0b1d64ddf9ed6921180331faf9661","expected_size_bytes":163437},"c70dc578-739f-5e2d-8528-1fea404b8caf":{"article":"LNEDS18M.430.S01","material_id":"1d8735ff-4f8e-5a50-a8a2-d34a97aa0cf6","name":"ЛДСП EXTRAVERT 18мм M.430.S01 Бежевый галечный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый галечный M.430.S01.jpg","sha256":"52fe1a01325305792f78e7b70aad205f8631b83a3c727532c74041c80074f2c8","expected_size_bytes":163437},"c697174a-562c-53f1-993c-aca8823abf7e":{"article":"LNEDS18M.431.S01","material_id":"202515c8-c56c-567c-9ab5-e854bb56d389","name":"ЛДСП EXTRAVERT 18мм  Бежевый древесный M.431.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый древесный M.431.S01.jpg","sha256":"ebf364ddd198853b6920e1eb9fbcfdc3b8c36d0a9d5d78c0940388925ec9cc9f","expected_size_bytes":163437},"b0032a28-0f9e-5670-b273-48ee331dbb27":{"article":"LNEDS18M.435.S01","material_id":"adcb12b0-717a-5e4a-9d63-3571eb473372","name":"ЛДСП EXTRAVERT 18мм  Серый бетонный M.435.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый бетонный М.435.S01.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"bcc13762-fbc0-5bf6-9a9f-8b3156076ed1":{"article":"LNEDS18M.435.S03","material_id":"373dd6e5-7a6a-55fc-9d12-b022994e3eba","name":"ЛДСП EXTRAVERT 18мм Серый бетонный М.435.S03","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\М.435.S03.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"7fe642c5-0fb2-50b2-bc87-4982d593ab36":{"article":"LNEDS18M.435.W01","material_id":"26289919-9712-57d5-83d3-c698a1f6a9d2","name":"ЛДСП EXTRAVERT 18мм М.435.W01 Серый бетонный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый бетонный М.435.W01.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"cee0a67e-391d-51ff-a5c4-cca275fa5689":{"article":"LNEDS18M.518.S01","material_id":"031346c7-22ac-54d7-99a9-2fa16135a2c0","name":"ЛДСП EXTRAVERT 18мм M.518.S01 Коричневый мускатный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Коричневый мускатный M.518.S01.jpg","sha256":"d3c2e8b1b730d53a2f90371cca3df93ddd8a806bcbd42b2c240dca345b4d4b77","expected_size_bytes":163437},"1748c858-b322-5307-a07e-e80fccab33d9":{"article":"LNEDS18M.600.S01","material_id":"cf44d61d-c4a1-5555-bdee-d2d2271972b0","name":"ЛДСП EXTRAVERT 18мм Серый мостовой M.600.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый мостовой M.600.S01.jpg","sha256":"78f3e538bac05b9e62766c7379d1d50a795c9eca1d14389823b5c3ce19f9a6d1","expected_size_bytes":163436},"93de9708-7213-5665-add0-f514cc196923":{"article":"LNEDS18M.601.S01","material_id":"dad4a949-7826-5970-ad68-2f81f059f81f","name":"ЛДСП EXTRAVERT 18мм M.601.S01 Зеленый чайный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый чайный M.601.S01.jpg","sha256":"054d709663b3ecbdb1f38a1a91801c4f15387db8150f3f424008a173989c4f41","expected_size_bytes":163438},"07c682c2-6f7a-5bf4-9ce2-8bb53e4bfbc8":{"article":"LNEDS18M.602.S01","material_id":"785f79fa-9a9d-5df9-9a21-252cc3694508","name":"ЛДСП EXTRAVERT 18мм  Зеленый буковый M.602.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый буковый M.602.S01.jpg","sha256":"fcb5c816a24f34e5535f6f51953f5f46b7f16ce89a6f963c66f4f04f34be3d62","expected_size_bytes":163437},"5bf47c09-2885-556f-84a8-114c95f53208":{"article":"LNEDS18M.603.S01","material_id":"ee8e468d-716d-5b69-9ff3-87ead7ec8358","name":"ЛДСП EXTRAVERT 18мм M.603.S01 Зеленый тростниковый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый тростниковый M.603.S01.jpg","sha256":"31383464de63c44fbc6a02e2d3f03f9c7f9149460d6410d307f2d68b7c00a159","expected_size_bytes":163437},"0ce2245e-08a4-5163-be46-617949d22e98":{"article":"LNEDS18M.604.S01","material_id":"668b02fb-7eac-51cc-86aa-12c1c4a5359d","name":"ЛДСП EXTRAVERT 18мм M.604.S01 Зеленый еловый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый еловый M.604.S01.jpg","sha256":"27d6a69b432950b7424a9d79d0d00bef2474abde946ba82afc263b27342e5b75","expected_size_bytes":163437},"2465a836-3cdc-5d0d-89c3-b60e6d231003":{"article":"LNEDS18M.605.S01","material_id":"4c3e838b-230b-5075-ac6c-cef54a53e383","name":"ЛДСП EXTRAVERT 18мм  Зеленый мятный M.605.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый мятный M.605.S01.jpg","sha256":"d554f884acdc8b5110bb7462894070ef21d98b52ccfbadb702072ce7e0df576e","expected_size_bytes":9531},"860bf7cc-c8b5-5073-8dff-80de9cc05fcd":{"article":"LNEDS18M.606.S01","material_id":"38a13986-d75a-5011-80e3-04990d66b548","name":"ЛДСП EXTRAVERT 18мм M.606.S01 Зеленый ментоловый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый ментоловый M.606.S01.jpg","sha256":"953e7be9a84b283fd2d28e56082ecb90014a5e1f0e30e851ec55019411db2fe8","expected_size_bytes":16054},"08d78753-5e10-5dc1-90cb-8d21a6cef9f2":{"article":"LNEDS18M.607.S01","material_id":"cc823463-3a75-5f29-85cb-7307b9fbf127","name":"ЛДСП EXTRAVERT 18мм  Зеленый ивовый M.607.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый ивовый M.607.S01.jpg","sha256":"dca2ad079f88f83d53109b09359e466b34814b9d2c0587d8f87d852c9da029f4","expected_size_bytes":9533},"63766989-ea53-5838-bd03-dc177559e5f7":{"article":"LNEDS18M.608.S01","material_id":"1085557c-8302-5935-887d-6fb97c9f6a2c","name":"ЛДСП EXTRAVERT 18мм M.608.S01 Голубой морской","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Голубой морской M.608.S01.jpg","sha256":"a56b1d80e9e482f40b7265f7ca48424d6337dad213dfdef631784d51796a6bc6","expected_size_bytes":634},"108d3b54-aff7-5c0e-ab2d-fd4c7936c233":{"article":"LNEDS18M.700.S01","material_id":"02f2c6cc-cddc-510e-9f33-b1e72fdf639f","name":"ЛДСП EXTRAVERT 18мм Розовый телесный M.700.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый телесный M.700.S01.jpg","sha256":"0880b22791c1c4573890fe10f3469e186f1756cd74f6684e5e0217aa2f0cc588","expected_size_bytes":592739},"06a2030b-a350-5da6-ae7a-704d2e9f59e2":{"article":"LNEDS18M.701.S01","material_id":"4b14af9a-ec0a-57c6-8583-bb4e92b795a1","name":"ЛДСП EXTRAVERT 18мм M.701.S01 Розовый светозарный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый светозарный M.701.S01.jpg","sha256":"d32284084bbc89753c0aa7ddca60bad038dced2b8c7ed7eb08c5082040598871","expected_size_bytes":7632},"d3dbccf8-1773-5eb0-a932-50e172438eeb":{"article":"LNEDS18M.702.S01","material_id":"df2c6e2a-ba34-5da3-b554-0b37bc75b61b","name":"ЛДСП EXTRAVERT 18мм M.702.S01 Оранжевый цитрусовый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый цитрусовый M.702.S01.jpg","sha256":"40f64b83315ad4499a2c8b426bc9cea0cc132b662fb914ac5d9fc7c2645db77f","expected_size_bytes":593155},"147342e4-65d3-5681-bc71-e0021742e951":{"article":"LNEDS18M.703.S01","material_id":"e187525b-b418-5228-a3a2-e7ddf8bcdd65","name":"ЛДСП EXTRAVERT 18мм M.703.S01 Оранжевый коралловый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый коралловый M.703.S01.jpg","sha256":"dce7811b3db14bae3af5a6944c63fb79973a796d155e4d9e18bc5186ea112c2d","expected_size_bytes":593004},"9f0c277d-939b-549d-adb5-b2acd1a1ea96":{"article":"LNEDS18M.704.S01","material_id":"a125d674-e66b-58d5-9bc3-b5e31475dc8c","name":"ЛДСП EXTRAVERT 18мм M.704.S01 Оранжевый огненный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый огненный M.704.S01.jpg","sha256":"7b2fdf7b17c0457412ff46036e6c16d8570c6f76b33a26ddb46494f0764db512","expected_size_bytes":593128},"baa9d63c-4ed9-5b90-915d-983756e5088c":{"article":"LNEDS18M.705.S01","material_id":"ee86758f-2c01-5208-b5a8-2b9d6616a2ed","name":"ЛДСП EXTRAVERT 18мм M.705.S01 Розовый маревый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый маревый M.705.S01.jpg","sha256":"b8de1c4c6f0a8348fad38e034324e8567504ddb6a3926d5dc46d4005e7ee9142","expected_size_bytes":269580},"d1e498d8-65cc-5aac-8acb-ea371df09575":{"article":"LNEDS18M.706.S01","material_id":"c4df1c0c-d6fc-5d04-b74f-aa18c5986f70","name":"ЛДСП EXTRAVERT 18мм  Фиолетовый зимний M.706.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Фиолетовый зимний M.706.S01.jpg","sha256":"56bfe96fe5fd971fa796c6fa9274e1f4f3417aa4d50e872f9badab3261b2775b","expected_size_bytes":12875},"2436d192-78d3-571a-bf36-a31dc2b5b995":{"article":"LNEDS18M.707.S01","material_id":"85f997ca-aad6-5206-9c83-4ed756176c83","name":"ЛДСП EXTRAVERT 18мм  Терракотовый ореховый M.707.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Терракотовый ореховый M.707.S01.jpg","sha256":"f33c9bc8bb843c63d1cf857e676858d1a7ef7e3bf333ad9d4b089fcb2bcd8d2a","expected_size_bytes":282779},"e607f3e1-80dc-5530-808e-01ca9bdcd787":{"article":"LNEDS18M.708.S01","material_id":"563eb0f8-49ee-5f19-83b1-0be75c2e27ba","name":"ЛДСП EXTRAVERT 18мм  Каштановый чайный M.708.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Каштановый чайный M.708.S01.jpg","sha256":"1915c12adb1afccb50274818eb7e27b0039a4e20dbcc107192267906b08210a0","expected_size_bytes":662},"5f9badfb-9899-5273-9fa9-4dbafd0a7fa9":{"article":"LNEDS18M.709.S01","material_id":"8bc7f32b-f5b3-5e52-86ad-06b27993b598","name":"ЛДСП EXTRAVERT 18мм M.709.S01 Розовый древесный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый древесный M.709.S01.jpg","sha256":"03bf4c1037335e55f8fe2468250ac1402c0799d0637669b2f6fb22e4657af8f4","expected_size_bytes":594},"bee57b68-55b4-54d4-b780-209a45b7a930":{"article":"LNEDS18M.900.S01","material_id":"3b25a2f4-a53f-52a6-af90-f9e9a0d4cee6","name":"ЛДСП EXTRAVERT 18мм  Черный шунгитовый M.900.S01","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Черный шунгитовый M.900.S01.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"b1b71c07-79a4-52fc-a8be-5de95d85bf39":{"article":"LNEDS18M.900.S03","material_id":"225f8d94-2871-583f-b553-4d573ec9df87","name":"ЛДСП EXTRAVERT 18мм  Черный шунгитовый M.900.S03","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.900.S03.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"865227ed-cf8b-5dea-99a3-e0fe88f2c571":{"article":"LNEDS18M.900.W01","material_id":"f4e3b2f6-cb72-5ad5-b915-ecc8c3565fe9","name":"ЛДСП EXTRAVERT 18мм M.900.W01 Черный шунгитовый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Черный шунгитовый M.900.W01.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"f0558ffd-e0eb-559d-b5a1-ebc2ac321902":{"article":"K018 PW","material_id":"a7376cca-436b-5ee5-8380-c0a3403166f1","name":"Kronospan  Вяз либерти дымчатый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Кроноспан ЛДСП 1100х1400 мм\\K018 PW.jpg","sha256":"79102d102f788fa358c9eab31dd3a31a73007f43b26e1300dcc6916b1fc09267"},"3e1e99e3-7255-53a1-b52a-d7529961387d":{"article":"0775 PR (18)","material_id":"2c78b01c-7dcc-5099-b822-8717a695fd7f","name":"ЛДСП Ultradecor 18мм Красное дерево 0775 PR","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\0775 PR.jpg","sha256":"5e700e2cd853b325730ed1f1a1b16e425600e0b5a9e8e642a8bf81e5db754955","expected_size_bytes":19773},"3b1213e6-a70f-518a-b1cc-9003eeb8b29f":{"article":"381 PR","material_id":"401abc11-48aa-5b7c-ae83-ba6dd96ccfda","name":"ЛДСП Ultradecor 18 мм Бук Бавария 381 PR","thickness":18,"length":2800,"width":2070,"relative_path":"Столешницы Кроношпан\\381 PR.jpg","sha256":"6f41ee4b98e37500395dd66a0d3e129e76cfd559fd2d27ffe17ef24b254d67f6"},"24fc0de5-967f-5937-b1b2-962e764eac87":{"article":"K256 SN (18)","material_id":"8e5063bf-daf1-53a9-ae8c-0d485914c65e","name":"ЛДСП Ultradecor 18мм Ясень прибрежный железный  K256 SN","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Ясень прибрежный железный  K256 SN.png","sha256":"02dd5b933911bbf7c5cd855da20a21a86dbeebacd7a876e17d8213332aead9c5","expected_size_bytes":395357},"489c7373-8094-5521-9a24-aabb6eb5e8b5":{"article":"K535 RW (18)","material_id":"44838170-4ba6-51d2-acfa-2496d7833a0d","name":"ЛДСП Ultradecor 18мм  Дуб барокко золотой K535 RW","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\K535 RW Дуб барокко золотой.png","sha256":"a46b73898ce450e1ce674892de80364e7fe7e3481c057d8e01d91919a95a8928","expected_size_bytes":436963},"ea827485-bc0e-50c3-9862-1d40edd4ec07":{"article":"K536 RW (18)","material_id":"d074376c-8df4-5376-956f-723db48823d5","name":"ЛДСП Ultradecor 18мм  Дуб барокко янтарный K536 RW","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\K536 RW.png","sha256":"27a348ce49c257ca9878be2ac2ef44781eeb8dec4f5d4664bb0cdd271b1f6e2c","expected_size_bytes":461246},"b9b7d5d5-a303-553a-8ed8-eabe1c9ab15b":{"article":"K537 RW  (18)","material_id":"8e16fb6f-4378-5796-9f2a-378c4aff1ca4","name":"ЛДСП Ultradecor 18мм  Дуб барокко ристретто K537 RW","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\K537 RW.png","sha256":"d4192550cdcb7fd12bd9c144e7caf732f1648da50eae654fa73aeaa5638d09a0","expected_size_bytes":446969},"aed48abf-48dd-57d9-8061-7ef93733a7b3":{"article":"K538 PN (18)","material_id":"64e7bc2e-cc2a-5e03-80df-5d297ad641e9","name":"ЛДСП Ultradecor 18мм Ароза ласточкин хвост  K538 PN","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\K538 PN.png","sha256":"1427fa67a7c561d6c4f226de78d6fbffda95b2f9c87d76b3a6c28bfddbe2ed34","expected_size_bytes":457835},"1b070f06-4080-5cf1-a44f-05fdb7ef728d":{"article":"K539 PN  (18)","material_id":"f5f60fc2-c20d-59d8-8dbb-2bf88b0f1b03","name":"ЛДСП Ultradecor 18мм Ароза реликтовая K539 PN","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\K539 PN.png","sha256":"e032feda25c66fdba796e9974226b53a83d7c023384e0ebd03b0235b38e710db","expected_size_bytes":508996},"0579c57c-7f3e-5c47-b8b9-774b3777c398":{"article":"K540 PN   (18)","material_id":"9a638dea-c984-53e1-929c-2660877c44fb","name":"ЛДСП Ultradecor 18мм Серый Альбус K540 PN","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\K540 PN.png","sha256":"f6134ff56913b52e7347f474dfacefafb3af43fb8d027865c170d93f59cb922c","expected_size_bytes":651271},"0315bbdc-2a35-5b9b-b8f4-841d0ec14a1a":{"article":"K541 PN  (18)","material_id":"1d966e54-25c2-5e4b-9d37-4d917313c973","name":"ЛДСП Ultradecor 18мм  Тессеа серовато-бежевый  K541 PN","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\K541 PN.png","sha256":"53c5965f872b911c19bf3df383e4b434e5bee11a4ce0a7c84a292157a1b74b34","expected_size_bytes":691657},"81f7535f-91a6-59fd-870e-5ae671a4ab76":{"article":"K542 PN  (18)","material_id":"be20c8a0-f4f8-5cb6-aef5-0c6afc970226","name":"ЛДСП Ultradecor 18мм  Тессеа Мокка  K542 PN","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\K542 PN.png","sha256":"cb9cd0b107d3d8c60561e07dcb2122e9ffe3d2cb14080e50a8cb3f608abb9bbb","expected_size_bytes":684722},"3cca3f82-be71-566d-95ba-2b52136d2257":{"article":"K543 SN  (18)","material_id":"1ed8fc4f-0ee1-536c-96bf-42e1e43ad250","name":"ЛДСП Ultradecor 18мм   Дуб барбера песочный K543 SN","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\K543 SN.png","sha256":"d9dcf0feedfc06f2d371a255f8c8907deeec70ea1675236a7d9d3c546e2f24c8","expected_size_bytes":433016},"13d5bc40-b387-5485-bb0e-c39ff8eb2008":{"article":"K544 RW (18)","material_id":"f6290a82-6c83-5886-89ca-1a61b79388bd","name":"ЛДСП Ultradecor 18мм   Дуб сильверджек ореховый K544 RW","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\K544 RW.png","sha256":"4db6fafabdc2e245ba80cb2b483e33b4efe930be74b0ffc2c21445808b95b9b8","expected_size_bytes":491830},"c066d7e7-ad52-5c6b-9059-2fef14fb0307":{"article":"K545 RW (18)","material_id":"2330d077-9302-50d0-bb0c-dfbed88f7269","name":"ЛДСП Ultradecor 18мм  Дуб сильверджек винтажный K545 RW","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\K545 RW.png","sha256":"1225b78fee128d5818a050808a23480b8c8a9ae318edef02bacb209e8dde58a0","expected_size_bytes":524865},"1facd442-fde6-5772-a513-4d20a1127006":{"article":"K546 RW","material_id":"780d074a-8a36-5e47-80bb-70b6f0b62264","name":"ЛДСП Ultradecor 18 мм    Орех франклин карамельный K546 RW","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\K546 RW.png","sha256":"7b45a8789b394a9db079a3afc277bb1b65fb096ecc19f2acc53a1c0a92ef0f8b"},"c2213a75-cd89-5182-9098-7f96ccd4ee7f":{"article":"K546 RW (18)","material_id":"ac525a78-5837-5300-8396-9b18de10d9a4","name":"ЛДСП Ultradecor 18мм   Орех франклин карамельный K546 RW","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\K546 RW.png","sha256":"7b45a8789b394a9db079a3afc277bb1b65fb096ecc19f2acc53a1c0a92ef0f8b","expected_size_bytes":501339},"87e1e057-f1cd-58d7-8f01-3d9a87e5bbdf":{"article":"K547 RW  (18)","material_id":"ea6dd5a0-9c1a-50f2-9739-0a8c9e949d37","name":"ЛДСП Ultradecor 18мм  Орех франклин табачный K547 RW","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\K547 RW.png","sha256":"7b45a8789b394a9db079a3afc277bb1b65fb096ecc19f2acc53a1c0a92ef0f8b","expected_size_bytes":501339},"3b80f696-c7a7-593b-97f6-54e900af9400":{"article":"K548 RW (18)","material_id":"fbb98acd-9af1-5652-8d5c-b3a8e529a72d","name":"ЛДСП Ultradecor 18мм  Ясень кала дымчатый K548 RW","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\K548 RW.png","sha256":"5930c82138baa32c249e6d7f2b6d2d5833b832bfe9c9e27cd667a926bff67270","expected_size_bytes":534003},"a4a76808-6cbf-56f2-9f01-79774622252c":{"article":"0164 PE","material_id":"d6bf224a-9d5c-59f9-b30c-a97db2b20807","name":"ЛДСП Антрацит 0164 PE","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Кроноспан ЛДСП 1100х1400 мм\\0164 PE.jpg","sha256":"3f1e04bc78923780c61a0b2f868c519c1f1a8e7f18ba07912723837da993259f","expected_size_bytes":2774560},"aa908923-8134-59ea-8330-60891dabb5bf":{"article":"0381 PR","material_id":"47cfadcf-59c3-5c30-8cc0-93cacfbc01cc","name":"ЛДСП Бук Светлый 0381 PR 18мм","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Кроноспан ЛДСП 1100х1400 мм\\0381 PR.jpg","sha256":"e18f74f79cffbabd76814ffba87012b52d94c704b9ec6ea58d83503a5359dbc4","expected_size_bytes":21547426},"bb81bda6-0b6f-55e4-ade1-f3f997d90092":{"article":"8415","material_id":"c749f752-de56-5759-a130-20133a142bcd","name":"ULTRAMATT  18мм  Aquamarine 8415","thickness":18,"length":2800,"width":1220,"relative_path":"ULTRAMAT\\8415.png","sha256":"e1a4539a641de4a4fa093eeda569b299a26849c62a6b726a54047403788d604c"},"7c46349d-b9be-5f51-a80e-c840a025bc37":{"article":"8419","material_id":"04f836f3-a746-5f15-99a1-22c4ab7c514d","name":"ULTRAMATT  18мм  Silk 8419","thickness":18,"length":2800,"width":1220,"relative_path":"ULTRAMAT\\8419.png","sha256":"d9c488927befa3ce274f17057a2bc2c2264f10e38f7ba29aa87aff6443924789"},"04f3525c-8f7e-547f-a2be-544e0e6242c2":{"article":"8420","material_id":"a80f9473-ec0d-5fad-9e12-cdb752d12bc2","name":"ULTRAMATT  18мм  Cashmere 8420","thickness":18,"length":2800,"width":1220,"relative_path":"ULTRAMAT\\8420.png","sha256":"c96856ee7f27327a7de1f4e62762e15b84b9cf7a0570ac90f13f0e921f052acf"},"b2f1e1b3-ab68-509b-92f6-650e177dd1da":{"article":"8421","material_id":"49b09748-e781-5c66-a6d5-de99116ba37e","name":"ULTRAMATT  18мм   Ash 8421","thickness":18,"length":2800,"width":1220,"relative_path":"ULTRAMAT\\8421.png","sha256":"b6f77fa1a4a1698fa81c68c57f363d350d095648288e5f0f5985686e673f255d"},"c5afba77-7157-5a30-9c85-a768a0ffb63d":{"article":"8423","material_id":"ee9f2048-f6bc-5380-a915-828d9b9a1738","name":"ULTRAMATT  18мм  Anthracite 8423","thickness":18,"length":2800,"width":1220,"relative_path":"ULTRAMAT\\8423.png","sha256":"6f311458b89f79593a190e3ed48e8503a5f448bae3feb5386285766200a01d03"},"d8fb8856-fa62-57bb-8f61-39461c728ebc":{"article":"8424","material_id":"69642cb0-508e-5c5c-bb4e-d22f9597e2fe","name":"ULTRAMATT  18мм Asphalt 8424","thickness":18,"length":2800,"width":1220,"relative_path":"ULTRAMAT\\8424.png","sha256":"fecd26be50cb8b870301bab1f60ba9c02369cba51bd1bcc46eedfae1e2c22fcb"},"ad1e5647-fe82-5e14-a106-9a6ddf45e811":{"article":"8425","material_id":"9ff881ca-fceb-5af8-9eaa-7b3cd2d8a4ea","name":"ULTRAMATT  18мм  Basalt 8425","thickness":18,"length":2800,"width":1220,"relative_path":"ULTRAMAT\\8425.png","sha256":"019d795e22aafbd57242528b42a63e0bb10f1f49770523210e7154c999933186"},"6ea6dae7-fe89-50b3-9507-5d92027a4040":{"article":"8426","material_id":"7136215d-f5d0-51f0-9ff7-186625468316","name":"ULTRAMATT  18мм  Coal 8426","thickness":18,"length":2800,"width":1220,"relative_path":"ULTRAMAT\\8426.png","sha256":"8eda7e8dd12732855e56fc76c050c31474ba27a9c4664f34152feb1c4162eccb"},"6d7c39aa-b0e7-5c6e-8340-339b1f990741":{"article":"8429","material_id":"346595cf-1b1d-5a98-880f-44b1447cd088","name":"ULTRAMATT  18мм Baptiste 8429","thickness":18,"length":2800,"width":1220,"relative_path":"ULTRAMAT\\8429.jpg","sha256":"4f95d09b4d663a08eeae35171ffaf60dc1b4b5e061e04ee0b11f39a28e4c9a61"},"235b2563-f54e-5372-80a9-bce3601fd8d2":{"article":"8430","material_id":"cca42e07-2892-5bb4-8d79-881eb0a0c3f8","name":"ULTRAMATT  18мм  Eucalyptus 8430","thickness":18,"length":2800,"width":1220,"relative_path":"ULTRAMAT\\8430.png","sha256":"f5f4e1ed411e75c123c83b0b1cf658f861dc2a7caa5fcbc3460440dc04bd7769"},"788e52fa-4683-5782-b957-1415f5a4ad91":{"article":"8490","material_id":"c104ad47-682a-5e74-a70d-55a653a06662","name":"ULTRAMATT  18мм Black 8490","thickness":18,"length":2800,"width":1220,"relative_path":"ULTRAMAT\\8490.jpg","sha256":"f69aa7220100f2fc7b0d804837693df3ef04359d1119b10b325514992242c328"},"ab5e35a6-4373-5e3b-a351-2a2a39ff111d":{"article":"85383TopMatt","material_id":"45f6264f-ecab-5279-ab7d-0784efd15e5e","name":"Матовые фасады SENOSAN  TOPMATT 19.5мм Серый графит матовый 85383TopMatt","thickness":19.5,"length":2800,"width":1300,"relative_path":"Senosan\\85383topmatt.jpg","sha256":"f7e41f3e5bc36ea0cefcd4b23dab10c4df82f52255f2919adb2c856bf8083d8b"},"ddd446b1-a053-5ded-baf2-1d6d9ba83def":{"article":"AGT 6008","material_id":"57587a70-dd3d-54bb-8edc-10426b9d4ae7","name":"МДФ 18мм AGT 6008","thickness":18,"length":2800,"width":1220,"relative_path":"AGT\\AGT 6008.jpg","sha256":"40548cac0f10499dffa8cfb6701cfd721b0377d49c1529df7f458a13396aad68"},"30a23ebf-12c0-5730-8cef-869e4948c6c8":{"article":"AGT 729","material_id":"b5723962-101f-5a8e-b341-1e71e305de35","name":"МДФ 18мм AGT 729","thickness":18,"length":2800,"width":1220,"relative_path":"AGT\\AGT 729.jpg","sha256":"67bd53d1e7b239f12876a8c760d83c8ea8dcbc6548b045db487328dc7ac10f0b"},"bc14b9e6-6d7c-5748-8d2e-d5d00303cfc9":{"article":"BM05","material_id":"12edebe9-610f-5d88-99af-64f7f11400a3","name":"Фасады  B.Matt 18мм  BM05","thickness":18,"length":2800,"width":1220,"relative_path":"B.MAT\\b-m-05.jpg","sha256":"5b59078923237cd9bc0bb4c3e1589b63ceead9259bee0766c2457be181b0191b","expected_size_bytes":3859},"16f2b246-6a9a-53a0-bede-946c95842362":{"article":"EVS001 (3019)","material_id":"c5b3fbcb-a05d-5dd7-8826-f748f2fcb95d","name":"EVOSOFT 18мм Белый фарфоровый оникс EVS001 (3019)","thickness":18,"length":2800,"width":1220,"relative_path":"EVASOFT\\EVS001 (3019).jpg","sha256":"0180d7541626d78d57984697fa2c94d0f39fd67447e83338d8c3a092558d65e3"},"65d1b16d-fb6a-5f9f-828b-fb7bdffa9f2a":{"article":"EVS003 (3020)","material_id":"7e27fbda-967b-5381-bb8a-0979a1f6e462","name":"EVOSOFT 18мм Пепельный аметист EVS003 (3020)","thickness":18,"length":2800,"width":1220,"relative_path":"EVASOFT\\EVS003 (3020).jpg","sha256":"1f483585a1e59c1ec3a54f46c520503e18f047dec4724097920dffb7f9bb2667"},"359639bc-7518-59bc-b16c-c34e03f3e5f5":{"article":"EVS004 (3021)","material_id":"f6bc4a74-09ef-5439-8177-2b3909f827f0","name":"EVOSOFT 18мм Горный хрусталь EVS004 (3021)","thickness":18,"length":2800,"width":1220,"relative_path":"EVASOFT\\EVS004 (3021).jpg","sha256":"7dee9820fa576a815b017e7d01d5513256025b9525ccacf64e0ac67690920296"},"d932ef81-5528-517d-9cc7-2f798add16a3":{"article":"EVS005 (3017)","material_id":"4d5dcb01-3414-54c5-9155-0b6022667204","name":"EVOSOFT 18мм Стальной графит EVS005 (3017)","thickness":18,"length":2800,"width":1220,"relative_path":"EVASOFT\\EVS005 (3017).jpg","sha256":"8ba225b2e4f5d7087ab9977e7d176fca639fb009a9ab558390ea40e238060185"},"a73a625c-d52e-5445-9376-cadbed6e07d0":{"article":"EVS008  (3024)","material_id":"fae098f5-cde0-5657-b365-90197847f4dd","name":"EVOSOFT 18мм Холодный жемчуг EVS008 (3024)","thickness":18,"length":2800,"width":1220,"relative_path":"EVASOFT\\EVS008 (3024).jpg","sha256":"15d6c327f104c149d1d2b0fe7d07d8ee791dd06045a58a8292e2492cc2817539"},"05b04aa3-2835-5ba3-833d-322aae3d27a8":{"article":"EVS009 (3014)","material_id":"8f092925-43a1-534c-8fb1-c614fbc0576e","name":"EVOSOFT 18мм Дымчатый агат EVS009 (3014)","thickness":18,"length":2800,"width":1220,"relative_path":"EVASOFT\\EVS009 (3014).jpg","sha256":"6bca0c2a2121545d43b5b269a58f7cab376cffb24af1ada6682208b13396fbe6"},"8ba4d876-2f67-5f7a-b6fd-f3a5cdd74b2d":{"article":"EVS010 (3029)","material_id":"7b650264-b3ca-58af-896b-a9a354da8886","name":"EVOSOFT 18мм Холодный жемчуг Аквамарин EVS010 (3029)","thickness":18,"length":2800,"width":1220,"relative_path":"EVASOFT\\EVS010 (3029).jpg","sha256":"dba06332b2cad8a344404b9811ea9a0daa5aee97e9aee468f88e98b85c5cb2ae"},"896be1a9-15dc-5c51-8c26-f51917fa3381":{"article":"EVS011 (3027)","material_id":"726ace5d-0996-58e3-b8c9-08db0109b8cd","name":"EVOSOFT 18мм Сумрачный нефрит EVS011 (3027)","thickness":18,"length":2800,"width":1220,"relative_path":"EVASOFT\\EVS011 (3027).jpg","sha256":"85df882f9dc03de4702f2bf73ea04a3cee249a8f28b64cff913ad328ce22565c"},"2c1602aa-cdbe-5a2b-98cf-8797c08489a7":{"article":"EVS012 (3018)","material_id":"5a195806-e69a-5ae3-83e2-468f9941f81c","name":"EVOSOFT 18мм Белое олово EVS012 (3018)","thickness":18,"length":2800,"width":1220,"relative_path":"EVASOFT\\EVS012 (3018).jpg","sha256":"b4cec9b01aa4ec59c1051878d009b3a7fd30399ffda650946867fce4b993e319"},"8953e398-f053-5d4d-bdfb-fc49c2a8e4e6":{"article":"EVS013 (3016)","material_id":"645304e4-00d8-5f5f-841b-da5d25db92ab","name":"EVOSOFT 18мм Розовый кварц EVS013 (3016)","thickness":18,"length":2800,"width":1220,"relative_path":"EVASOFT\\EVS013 (3016).jpg","sha256":"563aa2ab9799fb98fca923370f910596aebdc71a3136183185c807bf7f4d14e6"},"4dfa2f1c-7e72-5534-a3bd-7df186392e51":{"article":"EVS014 (3010)","material_id":"b19aabc2-98d1-5a4b-a448-9c5ed359262f","name":"EVOSOFT 18мм Черная яшма EVS014 (3010)","thickness":18,"length":2800,"width":1220,"relative_path":"EVASOFT\\EVS014 (3010).jpg","sha256":"0040ac4f3345bcb621afe41736ad58cadd8c509e1f2de3020d07777e34aa4a8c"},"2d574e26-0642-5d74-94be-80d469efa0c8":{"article":"F206 PG","material_id":"4a2d012c-8da8-57b5-b0ae-111413260b1e","name":"МДФ PerfectSense 18мм Камень Пьетра Гриджиа чёрный  F206 PG","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\F206 PG.png","sha256":"5b14e8aefb095a53b278888e131b19be9e7e3808771d7a4193917b4024126252"},"2c91448e-7c40-5763-ba58-ed9ff39e71e9":{"article":"F812 PM","material_id":"12d040db-c08c-5f7c-8123-6d45e9beeede","name":"МДФ PerfectSense 18мм Мрамор Леванто белый  F812 PM","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\F812 PM.jpg","sha256":"02fe41d085af05827ea01b6286aa8307fb9dca615a7b418ed13c27a92f998383"},"a99b461d-7913-5e7e-acf5-413369e1fd1a":{"article":"FX 8300 R OLIV","material_id":"d563fb52-7b7c-56ae-9d56-73f5d1343cf4","name":"ULTRAMATT  18мм МДФ FX 8300 R OLIVE покрытие PET/PP, двусторонние","thickness":18,"length":2800,"width":1220,"relative_path":"ULTRAMAT\\FX 8300 R OLIV.jpg","sha256":"460187dd5b1e784c42b78fd96155b2c561ed9e1571165a81ddca2c1c1d8643a5"},"2854cfc9-2942-59f8-92a5-448345567aac":{"article":"K349 RT","material_id":"2187d09d-2dc0-56dc-98e3-676e7c2da661","name":"Шелковый Kамень K349 RT","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Кроноспан ЛДСП 1100х1400 мм\\K349 RT.jpg","sha256":"167e12aaa3599866df1dd83da2b4899767ede0a29cc6ce4e0a7988ac29d1b5a6"},"5a22ae79-6882-5438-9447-23de51830669":{"article":"LNEDS08D.300.W01","material_id":"5ff65d81-7af5-5598-8327-86dc85c4b70e","name":"D.300.W01 Орех Ставропольский ванильный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.300.W01.jpg","sha256":"314d1ac51c7e7f54af768209eba18ce933a7692e02fda6b494919daa14b49faf"},"b61a45de-ee37-58f5-b2ec-d7b84e5dd06c":{"article":"LNEDS08D.301.W04","material_id":"515c4e95-4c88-5a67-9f9c-17e67127d3e3","name":"D.301.W04 Дуб Уральский ячменный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.301.W04.jpg","sha256":"b4364c9b4e8b6ab4a4dc7f31d43317bbf9cfc784584079942f9b060d504bb9ee"},"21941a23-c08a-5f9a-bd39-75f0cd43bb7b":{"article":"LNEDS08D.302.W04","material_id":"91718ed8-9740-5b54-907c-c3911a699de1","name":"D.302.W04 Дуб Уральский какао","thickness":8,"length":2800,"width":2070,"relative_path":"D.302 W04.png","sha256":"5b0b13fecb9953a02a83adc3d6af9e12229f8c6df3bccb2c3a0b364a13aff39b"},"938cd76d-ec1e-5035-ac5d-ede4592dc1e4":{"article":"LNEDS08D.303.W04","material_id":"dcf00975-ff32-56f3-b5cc-004d5060bc89","name":"D.303.W04 Дуб Астраханский белёный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.303.W04.jpg","sha256":"ff0acf3559d90d87f4849dab843aabedb6d4fe091c715248a179bafed52558ce"},"3d73fc26-ed93-51ce-9291-ebb3774b910b":{"article":"LNEDS08D.304.W04","material_id":"e289b840-1c12-55e7-81b6-71eafa87dc75","name":"D.304.W04 Дуб Астраханский ржаной","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.304.W04.jpg","sha256":"0e818c01c7c99702d14ca2c508ec27751eeb050335840b80f403053e16403c53"},"0c8c3063-64a6-53aa-a00a-86ce4aacb23b":{"article":"LNEDS08D.305.W01","material_id":"60c4b6bd-fc68-5efb-a8b0-406adcf87db5","name":"D.305.W01 Ясень Тверской льняной","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.305.W01.jpg","sha256":"a186ce6878bff9416f42f3122127717557ff38d7cbb36341643d78ca7ded44c1"},"20b609f9-6303-57cf-97ef-d48fec36d39a":{"article":"LNEDS08D.306.W01","material_id":"f674f420-eabb-5007-a02a-a482bee5103a","name":"D.306.W01 Ясень Тверской ржаной","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.306.W01.jpg","sha256":"5f596a043b33982bf13a5555c0ce6b4d54f7926b4192bdb2de6cd0744d8aeef2"},"38785f67-c7d6-59e6-af61-f3e48bdcc122":{"article":"LNEDS08D.307.W01","material_id":"123685ed-1904-58d9-ad53-42097b0f55ee","name":"D.307.W01 Орех Ставропольский дымчатый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.307.W01.jpg","sha256":"fd9374220abb0b3072693ecb7203e038dc5dbd619a656a99d3e09c50480e802b"},"826cd1bb-4391-51b2-aaab-558d06bb56e8":{"article":"LNEDS08D.308.W04","material_id":"38cc8924-e31c-57a2-9bb7-992b4b463a48","name":"D.308.W04 Дуб Ладожский ржаной","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.308.W04.jpg","sha256":"4667d275479892b205dd7a64dd872804fd4e28daed731f1185667d4f46f1b120"},"93fcb55c-10cb-5b3e-81c9-d3a3501db4e5":{"article":"LNEDS08D.309.S01","material_id":"39847428-24bf-5555-ac95-8acb0ff56a50","name":"D.309.S01 Дуб Елецкий гречишный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.309.S01.jpg","sha256":"2e582bfe607c1ed0255cc89b46435d8441f130dd05239059b6da386140aa5b6f"},"d16c06fc-1a48-5785-a9a5-3c71d51e43dd":{"article":"LNEDS08D.310.S01","material_id":"2080aa4f-29bb-5592-b0b7-aba6a698462f","name":"D.310.S01 Бук Калининградский гречишный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.310.S01.jpg","sha256":"09626aeb8d8e69cf6c332e89005d9d753312e961028541abbb0dcc5080f5fc4f"},"388af185-69bd-593a-83ad-fa2881ad18c9":{"article":"LNEDS08D.311.W01","material_id":"53b05403-d519-5400-a260-c14466cdff50","name":"D.311.W01 Вяз Ирбитский дымчатый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.311.W01.jpg","sha256":"e984c6cf8407ab390a191932b639a618d404e2042b32b8fce5838c86ea598221"},"91f4aecd-ed1b-5622-a150-e82de3bd8cb6":{"article":"LNEDS08D.312.W01","material_id":"357b4d57-62f9-5a9b-b3c1-e651f1b69510","name":"D.312.W01 Лиственница Байкальская пшеничная","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.312.W01.jpg","sha256":"6119c6744f1d997e9e9ba953ba92291d1a2fb55561ab994220d890a6f4b5f5ea"},"b74c5918-791a-57e0-b650-3bad26e5f9fa":{"article":"LNEDS08D.313.S01","material_id":"c995f708-75d2-5c4f-87b9-10b0180fded3","name":"D.313.S01 Каштан Черноморский мокко","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.313.S01.jpg","sha256":"af8e7ca03f51629a8b817db0390f5e0759f115d586663e3d1bd08a242fff0d48"},"7ed1fb91-bf0d-5f03-b969-acee8e638984":{"article":"LNEDS08D.314.W01","material_id":"c614724b-73b2-533f-8bc5-bc507f705c1f","name":"D.314.W01 Каштан Адыгейский пшеничный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.314.W01.jpg","sha256":"c8af38337ccb5e5287b654dcde0b59dfb6ca782e3641ef3fcd69db8e103bf86c"},"3634f5df-6814-5cdb-b802-46ccb81adedc":{"article":"LNEDS08D.315.S01","material_id":"b40c4909-ab32-55b7-b696-542ba73463d0","name":"D.315.S01 Каштан Краснодарский гречишный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.315.S01.jpg","sha256":"a557847b1ccccf6b1c56dd75d5a88dd34aa6a4116d67d0eba76f5a14e7e52101"},"7d1a5792-75f1-51af-be67-b62fc80dfec0":{"article":"LNEDS08D.316.W01","material_id":"1b135e89-9368-5f15-ba1f-d67e3aefdbbd","name":"D.316.W01 Дуб Владикавказский пшеничный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.316.W01.jpg","sha256":"4a8464b23858c9ba866c9615cd2d6f6f93a071cffdf201f013033c9697789121"},"bbb414f4-d648-5385-967f-b51e1833b881":{"article":"LNEDS08D.317.S01","material_id":"853f5e11-77ee-54fe-81d2-36b43d5af8ae","name":"D.317.S01 Дуб Елецкий пшеничный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.317.S01.jpg","sha256":"db62b44ec2c612332939196df88b4014959bc0d59fb4e928fee327c53e87b20e"},"ac141398-72ee-558f-ae44-6b1e3f025c01":{"article":"LNEDS08D.318.S01","material_id":"2b8bcfbd-00f0-5b50-b765-cc4bfc96aa37","name":"D.318.S01 Дуб Печорский ячменный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.318.S01.jpg","sha256":"c8aa4da429e05070468527b47a2831a534a1718554bdf7a46d5b5a2e8f106efe"},"675839cd-526d-551b-ba30-9a4dd1d1262d":{"article":"LNEDS08D.321.S01","material_id":"76ad2c68-db57-5c46-aff1-c498a0caf031","name":"D.321.S01 Бук Калининградский мокко","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.321.S01.jpg","sha256":"e784ae0f15d3c58e2b9d758ae0501b36311a883448a8497e76753ffba6a2a5d7"},"333d1323-1bd2-5954-bbbd-1b8b61700ce0":{"article":"LNEDS08D.332.W01","material_id":"d9ed1a72-5c7a-5942-8db9-51ff7dff014a","name":"D.332.W01 Сосна Выборгская глиняная","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.332.W01.jpg","sha256":"e84a5a6374b401fd6bd041327d13f108bea4e79e7168f76b12c631e3244ece56"},"2555a1a8-bb57-5f13-9e29-20ca06d56168":{"article":"LNEDS08D.333.S01","material_id":"8227939b-4293-57b9-a2f0-e31672c8dde5","name":"D.333.S01 Яблоня Кубанская снежная","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.333.S01.jpg","sha256":"fc9d478b251ece1b4ecb4f40e94d833d35474846f9c9bb838e361fc22d307c5b"},"4b4d51f5-79dc-5f22-9160-522e18bce365":{"article":"LNEDS08D.339.F02","material_id":"69032025-35d4-5e00-a9f4-f1b16a7c1ad4","name":"D.339.F02 Сосна Мурманская снежная","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.339.F02.jpg","sha256":"b525524ddb435cdd22291662494b173d6dff352db78d19c49ba837cb2d7da951"},"f9cfe362-22f6-5134-9999-c9588a58e456":{"article":"LNEDS08D.340.S01","material_id":"3235aa01-d03e-539c-b771-2719297d34b2","name":"D.340.S01 Магнолия Курильская ванильная","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.340.S01.jpg","sha256":"7ca240d76cf1bf0c5209fd01a6341f76f0f89cb4452b9299a3e586a6a3a5deb2"},"4a2232fb-b843-55f1-90c1-f4378845f8cc":{"article":"LNEDS08D.341.W01","material_id":"a6395b62-ad75-5bb0-b8f2-b62e6c1ea46f","name":"D.341.W01 Дуб Коломенский молочный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.341.W01.jpg","sha256":"128d1059f337ab081f315de8528d5600ac6094d0b80ec0ae09cf14034ea0c7b4"},"4bf06a83-4d99-58d1-940c-941caaa8dcbb":{"article":"LNEDS08D.343.W04","material_id":"06a089d9-4ec6-5d1b-9bde-78673e7fac98","name":"D.343.W04 Дуб Суздальский молочный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.343.W04.jpg","sha256":"2337da575abb18896fe496d959d8df135f2707e26c3eb040e7003f1371f7112c"},"8e3fe2bd-f5ee-5471-a662-0f5bcdfb9239":{"article":"LNEDS08D.348.W04","material_id":"953c7e9b-c46b-5140-bcfc-5663edd31c6f","name":"D.348.W04 Дуб Никольский белёный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.348.W04.jpg","sha256":"2c66e51aa1c3259fd809d7f6b83fecfe3e2a399ab1bebb6b0be70b66d6f6ac69"},"02114c2d-9a39-565a-8540-0ceb52c8caf1":{"article":"LNEDS08D.349.W01","material_id":"db12dfbf-c742-50de-81f5-11d66bd93e4f","name":"D.349.W01 Тик Белогорский дымчатый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.349.W01.jpg","sha256":"a7e8b78039a650ac0c7c6bec5c120bb0a27ae1a346607dbd00d91641239ba1c6"},"141e1389-8d17-5a49-ac73-4cf5730d6dd2":{"article":"LNEDS08D.401.F02","material_id":"e4b3a025-9f02-565a-bad4-f12f064637be","name":"D.401.F02 Орех Ростовский платиновый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.401.F02.jpg","sha256":"4baf2857d30ba4a432be8e9f529160ae0003c550159534d9dab301be75e60b05"},"0f3f011b-2187-5f47-8166-ad741e4bd282":{"article":"LNEDS08D.402.W01","material_id":"618ad8b6-690c-5911-a602-69613366a531","name":"D.402.W01 Кедр Енисейский дымчатый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.402.W01.jpg","sha256":"f6c7475adbf10dd21ab45df8adb20360bf2a8f6e97f4e635a331d49c0933bd23"},"77ed41cd-d78c-55d6-9c45-55dafb17af82":{"article":"LNEDS08D.403.S01","material_id":"01ca9941-7ab6-5156-925e-419453283709","name":"D.403.S01 Дуб Елецкий дымчатый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.403.S01.jpg","sha256":"ea00bdfc02095f2f3f79e58d0d548af024bc737141ad24ce688d75b514fb28a8"},"1a495b7f-08cf-5697-acca-c5adb0a12142":{"article":"LNEDS08D.408.W04","material_id":"6bd63930-e7fe-5508-b4fe-80f99ea19403","name":"D.408.W04 Дуб Муромский какао","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.408.W04.jpg","sha256":"95fcfbd2e19f52e97f1450f3ccb4a5332a9a02397f47abb42bb43969e7f8a2fd"},"33a79540-70be-5bb7-8360-7b946499964b":{"article":"LNEDS08D.409.W04","material_id":"37a85acb-8270-5643-8d12-722283f5f651","name":"D.409.W04 Дуб Подмосковный снежный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.409.W04.jpg","sha256":"073d9facc1dc876909e60faa42c11b7ea7ae85812df783a0db4e579687c4baf5"},"87a403ab-e98c-5d57-835d-d12e1c1c40cb":{"article":"LNEDS08D.433.W01","material_id":"03eb5272-a2c3-5d5f-9fd9-ade75dd640ea","name":"D.433.W01 Сосна Выборгская ванильная","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.433.W01.jpg","sha256":"ee3e7b1e818e8686504e457fef4dc82b1c02198be6a8dfd5dd13a97442939fc2"},"52a56301-4cd2-5100-84c4-9c1a95c36599":{"article":"LNEDS08D.500.S01","material_id":"b2247910-bcd7-52df-a167-47db828cffbe","name":"D.500.S01 Орех Ростовский гречишный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.500.S01.jpg","sha256":"7ae3d9610ebf9cf3a14e088e967c05957b9a6026a3b1ff3a936533d25703b18e"},"cdc2f2ab-a3a7-5905-a773-c270c2ebb0a9":{"article":"LNEDS08D.501.F02","material_id":"b0504d77-239f-5e4d-8c82-e0f0c67bc515","name":"D.501.F02 Дуб Волгоградский лакричный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.501.F02.jpg","sha256":"22c0badddbd40946ec16f3d82707f2ca60274eb8e39fd17fa69abe6daa12add9"},"d4dfc6a9-13c1-5fd5-ad4b-b4c20d91de55":{"article":"LNEDS08D.502.W01","material_id":"68d610d0-7528-513c-85a1-e40d8433a79b","name":"D.502.W01 Ясень Тверской лакричный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.502.W01.jpg","sha256":"769e549284b8436694f0ac0fca3683163e559c50d3b062d92829c55930301156"},"954dd5d2-4038-5b66-b96d-7accf751c4d8":{"article":"LNEDS08D.503.F02","material_id":"c99beb0c-57c2-5e3e-a37b-fa89d9e969a7","name":"D.503.F02 Ель Дагестанская шоколадная","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.503.F02.jpg","sha256":"6c07e6e6070ee3a440091c3c021039c381b38831032cb1b94842374b47d6db84"},"e4d9cee8-6ac6-5918-abd1-14b35ff6ad0f":{"article":"LNEDS08D.504.S01","material_id":"c6e3b067-f193-5960-8aa1-93376ffa3b13","name":"D.504.S01 Каштан Черноморский шоколадный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.504.S01.jpg","sha256":"59f293d667cb96b1161caf03efa39bdd2d78c68944b9b75c2a6c31cd07981746"},"ab150a78-606d-548a-a9a3-a55bf6cea7f4":{"article":"LNEDS08D.505.W01","material_id":"3999d946-e2e7-5b50-9b71-36d79cd68a2e","name":"D.505.W01 Каштан Поволжский шоколадный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.505.W01.jpg","sha256":"daea603612b6dcc3eab4be12396a97fb50ae2f88a274018e60c24e1fda9e4a3a"},"24b04f37-6c11-57ae-8410-27b847482b02":{"article":"LNEDS08D.506.W04","material_id":"9b74a00d-267d-5430-b2e8-d6a54065eb3d","name":"D.506.W04 Дуб Старооскольский гречишный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.506.W04.jpg","sha256":"29ca04f53a5ecb55c6300b4a09797afdc7a6d3189a3840e0e8388ab2d475ad9b"},"81aeb708-63ed-50b9-83b5-338caf87b4c8":{"article":"LNEDS08D.507.S01","material_id":"21348a1a-56b9-5386-a1ec-86b1186383b0","name":"D.507.S01 Орех Светлоградский какао","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.507.S01.jpg","sha256":"761e99ebade02a33b48cd4d523b888c64eac9538c9d7d79feb066129ce0d974e"},"1ab36895-5551-5af7-8b0e-11f07c34b9d2":{"article":"LNEDS08D.512.W04","material_id":"0cd88199-2e33-5e09-83ad-0d658e805b89","name":"D.512.W04 Дуб Казанский глиняный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.512.W04.jpg","sha256":"1ca0867a54b60bf30bd8f6e0f52d1fd5f907ebe5c283419829c27b3eb535ff23"},"7cb472c6-8054-5d10-a43f-44466105b06b":{"article":"LNEDS08D.513.S01","material_id":"e78ce72d-8a67-59a6-a5a6-0896936fc0b1","name":"D.513.S01 Дуб Печорский кофейный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.513.S01.jpg","sha256":"9c5db62216e12a87fb5f40af9f1ec7fde35f6762ddc1f7ed8a96754361dfa2a2"},"f116ed8a-9df8-54b8-af49-b725cae9cafe":{"article":"LNEDS08D.514.W04","material_id":"76e4fe8c-dc02-52a3-bb8a-7ca17e28bb8e","name":"D.514.W04 Дуб Владимирский ржаной","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.514.W04.jpg","sha256":"9b07d6fc520008b09c993f1ac4d1101da81f02ed68b616a9092f19f71de3bbda"},"eb45eb3e-fd0c-5b47-971e-e9ad23ea36b2":{"article":"LNEDS08D.516.W04","material_id":"96159fc8-5385-5dfd-ba56-69d536647771","name":"D.516.W04 Дуб Савинский шоколадный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.516.W04.jpg","sha256":"a47fcdd88a2398555abc3031a295b418777b5419dc89e59dd956a7b932b71dc0"},"aca94bd4-4d40-5148-af12-0703cbc7cb24":{"article":"LNEDS08D.517.W04","material_id":"9a76066f-ecc7-5c60-bec4-d254c2b9912c","name":"D.517.W04 Дуб Муромский глиняный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.517.W04.jpg","sha256":"6813fb0ad8ec3a1f0ea0238adb19334fefa9cae8b4d75e53eee3fe9d380c2edd"},"9a0cfba2-2060-579e-896c-808858fe53cd":{"article":"LNEDS08D.519.S01","material_id":"cb45dbc0-1371-5582-94b0-dada147c5733","name":"D.519.S01 Орех Ростовский глиняный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.519.S01.jpg","sha256":"824b3103b5f73e57016802d4f4889e373ba707601deacf01859d94cd71c8b2c0"},"d8b5ab7d-bed3-5456-8220-7fa98d323471":{"article":"LNEDS08D.520.W04","material_id":"b931acbe-cd61-5a49-b49b-cd0c51c1a39d","name":"D.520.W04 Дуб Уральский гречишный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.520.W04.jpg","sha256":"e9745e62ae18bd7147751bb1c9e3f51f25f4dba222de277de6b51f77fa4c6fb5"},"68f49f92-dd54-59a2-befd-0ec92099b487":{"article":"LNEDS08D.522.W04","material_id":"6ea94cd5-299d-5a44-8b99-c94bb7e3d46f","name":"D.522.W04 Дуб Орский никелевый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.522.W04.jpg","sha256":"bab282d5dd096e08bc5d99c6eb83ee3a63b70c86f7b4933480669afc8ea0667a"},"be6374be-72db-5d21-b5fb-e749146bbf5b":{"article":"LNEDS08D.523.W01","material_id":"50889939-6af9-5ac1-bb17-70880c3437b4","name":"D.523.W01 Каштан Поволжский глиняный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.523.W01.jpg","sha256":"bc34861289f097d8b61e7a1fe3c1ffe73a2e44c0fba96f05cba6578a25a5cbfa"},"dc1e525e-d9f8-58df-92b4-b6a7694b0388":{"article":"LNEDS08D.524.S01","material_id":"7204aa2c-67f4-5606-86cc-99e2a9647428","name":"D.524.S01 Орех Ставропольский какао","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.524.S01.jpg","sha256":"2023e9d6dcef310eedb78eb60c3b7648806464624d256b07732a67404eb1b9ec"},"a3f48c49-e4f9-527a-9563-c78a11206db5":{"article":"LNEDS08F.323.T01","material_id":"f8ff1b11-4097-5011-bd57-99b706381d00","name":"F.323.T01 Мережка Московская льняная","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.323.T01.jpg","sha256":"e732de9169ef2c519bfc834fd6d45beee82e93eba2122aa1ae5817d3c78231f3"},"ef5e393a-85b0-56ca-aca3-2bf8ecd3fd31":{"article":"LNEDS08F.324.T01","material_id":"290d0372-9f9e-5e5c-a572-737815c4ca90","name":"F.324.T01 Лён Тверской молочный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.324.T01.jpg","sha256":"467b09397f1a975cdb92ed2cac88e2df8bc8bcea734d65688c4cae4a9ec5b6e2"},"15d89e30-9406-586d-bdd4-4f0949d747e9":{"article":"LNEDS08F.336.M01","material_id":"2583c2be-ca69-522a-96f3-0b4fccc113e2","name":"F.336.M01 Латунь Барнаульская сатинированная","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.336.M01.jpg","sha256":"a294ca151fb6b62bb218e8b452dd38bede2d112b8f26cab2679d8ba37f045e81"},"9f9c2d17-dcb2-531a-8206-8f69c3bbefc9":{"article":"LNEDS08F.337.S02","material_id":"8bc8e1b4-3d2b-59fc-a1c5-c20f753cdaa4","name":"F.337.S02 Монисто Марийское бронзовое","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.337.S02.jpg","sha256":"5893657ceb1df562d02baabb04398f145574cef7c9b75e09dd8b5e8cdf258bcd","expected_size_bytes":5754411},"6fcc1ef3-fa25-5dd3-9ce1-d120a1c2c33c":{"article":"LNEDS08F.345.F02","material_id":"6778b145-9818-5554-9c06-081b548fa9e6","name":"F.345.F02 Кварц Петрозаводский дымчатый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Кварц Петрозаводский дымчатый F.345.F02.jpg","sha256":"c78be591af15cf41b78cc72d1f4d8a5751ed3f2e90743f135f69714b1a1c35bd"},"6049c036-9b27-5860-bd78-df74a96b4f2f":{"article":"LNEDS08F.346.M01","material_id":"c8a17cb7-4101-5001-9135-bd6f30638530","name":"F.346.M01 Золото Амурское белое","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.346.M01.jpg","sha256":"3870f07350540dc921f9c435840a2e0364828e7a68da3e7fc41691ec71996e24"},"eb251444-6f48-5677-9799-6bc207a723c0":{"article":"LNEDS08F.347.M01","material_id":"51af3d9f-79b2-552b-ab42-469aad95265a","name":"F.347.M01 Золото Амурское розовое","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.347.M01.jpg","sha256":"d35f4bb9ddc5ea1edcbd577af54976eccbd72df87f33e5e7604e6ac3bd28cdcb"},"92dc7cf6-8af5-5693-b9ed-a1ce29c62e98":{"article":"LNEDS08F.400.M01","material_id":"ae68825a-665e-5651-a529-dc9b7b73bc90","name":"F.400.M01 Серебро Чукотское черное","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.400.M01.jpg","sha256":"54d81582c8c29f75a02442b2316dd824bc03aaa9755a39ed240250e9cb25fdc8"},"50339330-49e4-5edb-83fc-9a1f87295065":{"article":"LNEDS08F.404.T01","material_id":"2929876d-3d0f-5c5d-8f37-caa2cba0def1","name":"F.404.T01 Лён Тверской серый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.404.T01.jpg","sha256":"39325042e4482d249aa2329326184aaf6c079db52c127b55856e9192f9d7af51"},"049fd7d6-ce80-52ae-9dcf-c6c945a6abfe":{"article":"LNEDS08F.405.M01","material_id":"84a8607a-78c6-5758-8148-63f272ecd636","name":"F.405.M01 Серебро Чукотское дымчатое","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.405.M01.jpg","sha256":"28b8a57db0bc6fb520cde0fd113f29aaeb77fd4601dcea76eaaf41dc428a7950"},"f7f35ce1-0d34-5649-bba5-84497037008e":{"article":"LNEDS08F.406.F02","material_id":"45cd1089-097d-5f9d-b88b-421fc8434225","name":"F.406.F02 Бетон Норильский угольный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.406.F02.jpg","sha256":"b87afdfc989f076a2c70878427be991c8cab3ed6b63fbdf573b8c42dda53c0a8"},"0043274e-d5bd-51e4-bbc7-56583ce372e2":{"article":"LNEDS08F.410.F02","material_id":"23225207-bd61-5b44-b09f-c110caaaab5c","name":"F.410.F02 Известняк Ленинградский дымчатый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.410.F02.jpg","sha256":"4986dc4a258f30efc27d37c224a9bc01aae4e9a89df5fe128fd450501fa66f99"},"b4289a29-4126-5f29-85bd-5c90fcb4245e":{"article":"LNEDS08F.412.F02","material_id":"6aca3425-06c4-582f-8a67-2e9010653507","name":"F.412.F02 Алебастр Павловский серебристый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.412.F02.jpg","sha256":"3e0e6ecc1b8289d639dfe0abf46dff9ab0b1d5245caf7ea356ac9055e5895d25"},"a6eea2ab-93b1-560b-ba4d-4d2a2d0d28a4":{"article":"LNEDS08F.413.F01","material_id":"4b6985c9-9c7f-5c3d-9493-75752f2cf2b4","name":"F.413.F01 Сплав Белгородский светлый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.413.F01.jpg","sha256":"01883091a612ed3055f6fee0d7c450ad8ee7125cab0c845eb176ad75ae52f687"},"2ebd947c-14bd-5c7d-ad60-83714e693738":{"article":"LNEDS08F.414.F01","material_id":"24225db9-079f-527b-bd4a-f40c6a07f28d","name":"F.414.F01 Сплав Белгородский темный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.414.F01.jpg","sha256":"ed28afb044e8870376f744a5c64ddc75420ea7ddbd194e2816b45c46ede86cbe"},"79f28d88-7a50-5012-a09d-c570d8de1b57":{"article":"LNEDS08F.416.F02","material_id":"6fafadf7-fb17-582d-be33-3d9ee29ea077","name":"F.416.F02 Сланец Алтайский снежный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.416.F02.jpg","sha256":"a152e6af5fc0dd0249854c246f73ec979cbc10cfc87adea7c01be056a6190984"},"c11e75fd-6b34-5907-801a-d2c7ec86e0eb":{"article":"LNEDS08F.417.F02","material_id":"5e8fd28c-2e6a-5c68-a536-d951dc355988","name":"F.417.F02 Сланец Алтайский смоляной","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.417.F02.jpg","sha256":"a8612acec731294fb5ada090955d5dd1bb4d11283db767d88f9d7f5d4c9861c7"},"07f2a57f-f291-5fc0-84af-bdd1bbbca866":{"article":"LNEDS08F.434.F01","material_id":"e37e8d3d-1aa0-5669-a83b-c05abc34b7a1","name":"F.434.F01 Цемент Вятский туманный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.434.F01.jpg","sha256":"0aa23c9c59f6973dac5647b8da3153a8790101da800f5df2e8fff28845c1b036"},"70075dec-3abf-5e68-9370-72cc4e74b9ce":{"article":"LNEDS08M.100.S01","material_id":"ec3ee39f-2335-5a4d-af54-9668e59cba07","name":"M.100.S01 Белый воздушный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.100.S01.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"dbc96ab3-16a6-55e2-aea4-1df107715b9a":{"article":"LNEDS08M.100.S02","material_id":"0c799063-4ec0-56ab-875f-6352acbea205","name":"M.100.S02 Белый воздушный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый воздушный M.100.S02.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"6a83aee4-33c1-506c-9de8-b9e12d66b41b":{"article":"LNEDS08M.100.S03","material_id":"3560332e-b04e-5675-b454-3ecbf11406d3","name":"M.100.S03 Белый воздушный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый воздушный M.100.S03.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"20d136ad-236b-56e7-9aef-bd7c59c4ce20":{"article":"LNEDS08M.101.S01","material_id":"4f423858-0a8e-5ae8-8569-a8306d80cd34","name":"M.101.S01 Белый снежный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.101.S01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"b9d67778-4e64-5a54-bd83-30bc041c01c9":{"article":"LNEDS08M.101.S03","material_id":"ee5d385e-4289-5ae2-9d3f-af6d9bf18bde","name":"M.101.S03 Белый снежный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.S03.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"3819a047-1d02-531c-bcf9-fae6c0b3bf5a":{"article":"LNEDS08M.101.T01","material_id":"3d1e37dc-af0c-5555-bb7b-6689bd8f68aa","name":"M.101.T01 Белый снежный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.T01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"5e71f954-d619-5bf2-b7b3-4aeff77d1373":{"article":"LNEDS08M.101.W01","material_id":"aee6d4d2-d663-5272-8cf7-8c2ada253fc5","name":"M.101.W01 Белый снежный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.W01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"8cac382e-f57f-58eb-947e-7960cd5fb573":{"article":"LNEDS08M.200.S01","material_id":"df76c938-7c92-5cf3-ba22-f19196840183","name":"M.200.S01 Голубой пыльный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Голубой пыльный M.200.S01.jpg","sha256":"69a715fac0d9d0bda52ac212cfe5a8af5595e87efc815a92c94572d8e235fe57","expected_size_bytes":163437},"0c4efeb7-9f9b-5416-9dcd-21d183d8f675":{"article":"LNEDS08M.201.S01","material_id":"33bebe78-7f44-5852-9d35-d2c2028d7c43","name":"M.201.S01 Синий скалистый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий скалистый M.201.S01.jpg","sha256":"75f101722a336cf876205e76b21dc5ebf3947a54c87ea3a27b759332d0f06378","expected_size_bytes":163437},"64b60ed2-9a50-5da4-97e9-f2517d4a9ce8":{"article":"LNEDS08M.202.S01","material_id":"5f09a877-2c96-5955-acf5-69082a81bada","name":"M.202.S01 Фиолетовый небесный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Фиолетовый небесный M.202.S01.jpg","sha256":"1244c7fe37334462d69670951a7714f99f9f5acf1c90594afc8c5a64a5bf2f0f","expected_size_bytes":269126},"eb99e976-0975-5466-9fa6-cd5a799bce09":{"article":"LNEDS08M.203.S01","material_id":"d9e37b57-c492-5d41-9cee-8a5b3b526dfd","name":"M.203.S01 Синий дымчатый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий дымчатый M.203.S01.jpg","sha256":"b04e22353572d30744abc3564cd5d8267fc7fbbb4427941637cc8a6182a28d21","expected_size_bytes":591620},"c68dc352-25e2-5766-9cde-428fedc132c1":{"article":"LNEDS08M.204.S01","material_id":"1c3b6862-599d-5c4b-a745-acb90d06a0b3","name":"M.204.S01 Синий пыльный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий пыльный M.204.S01.jpg","sha256":"91678cd88c19ba8056713fb8895650ef398c29e0e93a2a85c3082133954a9f8e","expected_size_bytes":24662},"ee6ca337-69fb-527a-8aef-6977df8fd62d":{"article":"LNEDS08M.205.S01","material_id":"de654d47-df74-50b9-bdc3-7541111db836","name":"M.205.S01 Синий кобальтовый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий кобальтовый M.205.S01.jpg","sha256":"3a975bffc17a67b877e057f6e0e511d291009901aaf56807ebe593bba63eb5da","expected_size_bytes":7632},"6be0fe75-1a17-5275-82d1-e1e3a88d9cbb":{"article":"LNEDS08M.206.S01","material_id":"57534d0e-7908-5dde-9c24-201cf1ee614a","name":"M.206.S01 Синий смоговый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий смоговый M.206.S01.jpg","sha256":"b63809d789fa0247fd1ee6c2b89a3ba40fcf2ab335a1c04cec786eeadd895f11","expected_size_bytes":33310},"49c394fc-5292-5c59-be66-093384dd21ac":{"article":"LNEDS08M.326.S01","material_id":"7c2929a2-8fd6-56d8-baed-b990b11b2380","name":"M.326.S01 Бежевый кашемировый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый кашемировый M.326.S01.jpg","sha256":"e837af9fc6a670035dd1aacb0f129dcdfb303cb0fd6bb158b0d987ba13b611a1","expected_size_bytes":163437},"0a3bccd4-1651-563f-b7e7-ac376125c604":{"article":"LNEDS08M.326.T01","material_id":"2c6de853-84c6-516e-9377-3b4e42afd0f6","name":"M.326.T01 Бежевый кашемировый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.326.T01.jpg","sha256":"e837af9fc6a670035dd1aacb0f129dcdfb303cb0fd6bb158b0d987ba13b611a1","expected_size_bytes":163437},"7fad122a-7811-518f-a657-b1ded03f6443":{"article":"LNEDS08M.327.S01","material_id":"0de5ad02-325b-5e94-a767-4d9df173783f","name":"M.327.S01 Бежевый грозовой","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый грозовой M.327.S01.jpg","sha256":"bde5947dd50f90e215257e2c86be4a03635c9bf2d7631cf9819dcbb7be253d9f","expected_size_bytes":163438},"b1b12b7e-5051-58a4-87ca-3af0c1e10b5f":{"article":"LNEDS08M.328.S01","material_id":"0e3b105b-2c2c-5d66-ad1d-65afa6675de3","name":"M.328.S01 Бежевый льняной","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый льняной M.328.S01.jpg","sha256":"dad96c6f13e73173d226d76e11a6f9cc849923fe0908eb75bb1c3fac49e99885","expected_size_bytes":163437},"5d85604b-db31-5f7f-94f3-f9cd4aad20e5":{"article":"LNEDS08M.329.S01","material_id":"4d3cd380-9c7f-52f6-b0d8-3489ca060383","name":"M.329.S01 Бежевый зерно какао","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый зерно какао M.329.S01.jpg","sha256":"f6a4a5d3ac1d1016063ac3c4a4aca61b46f9e3936dfbefcd5f4212631e0233e9","expected_size_bytes":163437},"874e4b20-0215-5540-bbf6-aa8e095ea62a":{"article":"LNEDS08M.330.S01","material_id":"adb70bc9-dc38-5960-b9c3-c2473faeb122","name":"M.330.S01 Бежевый дымчатый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый дымчатый M.330.S01.jpg","sha256":"4bb02df8ac24f8a9cfeaab69b4aa808e3d4eff23750ceb45d49c7e033ff85ce8","expected_size_bytes":163437},"b94b7a39-38bf-5b2a-baad-e12069ed3516":{"article":"LNEDS08M.334.S03","material_id":"77e960e4-4f71-59a3-9289-278f47934c05","name":"M.334.S03 Бежевый песчаный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый песчаный M.334.S03.jpg","sha256":"4672d21c197bd7e48b4dc9beb34ed1582f9d97c7a96c34939ff39f991898ae1f","expected_size_bytes":9533},"decded8c-a984-5982-97e4-58d25dfe1ac6":{"article":"LNEDS08M.335.S01","material_id":"9aa731dd-d4b3-552b-8330-f03da7ff492a","name":"M.335.S01 Желтый лимонный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Желтый лимонный M.335.S01.jpg","sha256":"37ec9cb7d9f6cc61d4859ef2382a5ac062c7ab16f28197283bfe4fa9134c664a","expected_size_bytes":33417},"b74dea5b-0691-56a2-af4a-0ea4d64c0232":{"article":"LNEDS08M.338.S01","material_id":"8e638072-e977-5f46-983e-c4f0e4ea8d2a","name":"M.338.S01 Бежевый кремовый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый кремовый M.338.S01.jpg","sha256":"20ff1d21d1d747891a9bf0e7a1a0bca4ff2d44ffbe6690524a0ae12ed4823816","expected_size_bytes":592696},"be3fc4a2-2413-54e4-8c13-d69458dc2460":{"article":"LNEDS08M.344.S01","material_id":"9f6931b4-2443-5bdd-96ef-cb3ec344da4d","name":"M.344.S01 Желтый лаймовый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Желтый лаймовый M.344.S01.jpg","sha256":"136b35c3d772182470dccf8f7fbbf8b0d5eca99f27f74439f9b5c05ca8155675","expected_size_bytes":592966},"5b626361-20a3-5455-a149-2d9e9ca25c87":{"article":"LNEDS08M.418.S01","material_id":"f7cd4f65-3871-57bd-b539-aa1f3d03cd17","name":"M.418.S01 Серый туманный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый туманный M.418.S01.jpg","sha256":"144e4cf288fddda1e122c482b497a92ab93f33c456f789d41a0f1a3c5a258cc1","expected_size_bytes":163436},"5db850da-e186-587d-a7e2-b6c3d4844dba":{"article":"LNEDS08M.419.S01","material_id":"2fd13046-60e9-5c89-b302-9378b7b4ef44","name":"M.419.S01 Серый галечный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый галечный M.419.S01.jpg","sha256":"c7213c47a9c540ee6182f9d04a738316626980156ef72ec1654cc523d8134791","expected_size_bytes":163436},"d816f847-3904-551a-8d33-0a36701c317c":{"article":"LNEDS08M.420.S01","material_id":"e4836014-eae0-51b6-94f2-37b39aa1cb1c","name":"M.420.S01 Серый гранитный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый гранитный M.420.S01.jpg","sha256":"87e05aac5259f003795129e3109086908d4520c5511a61fae549302c5f4d3a11","expected_size_bytes":163436},"61a8f623-181a-55fe-bfd7-8e884c978d67":{"article":"LNEDS08M.421.S01","material_id":"0ef36c37-8d36-5009-9a3f-f8dd3fd3841d","name":"M.421.S01 Серый доломитовый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый доломитовый M.421.S01.jpg","sha256":"266a88014153a8337d76bd91f7b34f1f4f1ef06bbaf5229d585a77c00eff8f0c","expected_size_bytes":163436},"5c0770ef-3f3c-576e-af6b-9ba5ba7c8051":{"article":"LNEDS08M.422.S01","material_id":"bc3c0b85-147f-5607-9d68-f8036bd3cfe9","name":"M.422.S01 Серый сажевый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый сажевый M.422.S01.jpg","sha256":"dfa0fa1da8ea18a06c63e6baecfbd767d5cfab672acaf2bf07536d85ed0f488f","expected_size_bytes":163437},"15407ffd-d042-5014-aa42-f0f3cf7746f1":{"article":"LNEDS08M.423.S01","material_id":"2f8f0e7c-0454-588c-8ee3-51cb2c224784","name":"M.423.S01 Серый графитовый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый графитовый M.423.S01.jpg","sha256":"158232930e0a80819217c04b2590cd2b77d6979db3fec8dbd4823c87e101cde9","expected_size_bytes":163437},"b0027fb8-8ae0-540d-8c1e-f295ad1a5498":{"article":"LNEDS08M.423.T01","material_id":"c1c56a65-2f1c-5506-b893-d682d16cc0dc","name":"M.423.T01 Серый графитовый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый графитовый M.423.T01.jpg","sha256":"158232930e0a80819217c04b2590cd2b77d6979db3fec8dbd4823c87e101cde9","expected_size_bytes":163437},"43d96a8d-4f12-55d4-989f-0c057a2b0fce":{"article":"LNEDS08M.424.S01","material_id":"2cc33c26-b6c9-5d0c-a3bf-85b846f82ccf","name":"M.424.S01 Серый пепельный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый пепельный M.424.S01.jpg","sha256":"6941153e7ebbdf894cbaf7dbfdc8799aa6f6c9156cd9913cf4b27eef0ebcd264","expected_size_bytes":163437},"6740de66-08ae-5178-ae29-f644749fb42c":{"article":"LNEDS08M.425.S01","material_id":"6902e27a-f57e-5b02-baf7-f110b673021c","name":"M.425.S01 Серый пасмурный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый пасмурный M.425.S01.jpg","sha256":"93edc3c1209806d1a9546a5e4fceb7bc0b8755c746dcf5cee316baf75bce9660","expected_size_bytes":163436},"fd91b8df-1dbb-51c9-83cd-72d0e2be0189":{"article":"LNEDS08M.426.S01","material_id":"617ceeb7-f149-533e-ac76-0e4b677d00f9","name":"M.426.S01 Серый сумеречный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый сумеречный M.426.S01.jpg","sha256":"fbbf49ccc45a832b1f00aceafabf2fa485135fe135c4deeb3b7b3f5327d89991","expected_size_bytes":163436},"af7b5bb4-598a-556d-b273-5d7ec79adfac":{"article":"LNEDS08M.427.S01","material_id":"e3f3633a-b156-57d1-9f5d-16b6893ec515","name":"M.427.S01 Серый вулканический","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый вулканический песок M.427.S01.jpg","sha256":"710d9cbb4be881633aa65d2a573f0cbd636863fc3350ea0db91f0c8e08bd1375","expected_size_bytes":163436},"a7c72bc0-7022-52b5-b42e-9a7d1818e2c3":{"article":"LNEDS08M.428.S01","material_id":"328df57b-6943-52c6-b0c1-a3dc0c3295ff","name":"M.428.S01 Серый древесный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый древесный M.428.S01.jpg","sha256":"0450529df1f922e27dec6406cf9d5eff58cea1f30ab83638887d882f20f740bb","expected_size_bytes":163436},"d38f6829-744a-54bb-98cd-c1a6d3f709bc":{"article":"LNEDS08M.429.S01","material_id":"09244b50-33c6-534f-b1ef-25945f38901b","name":"M.429.S01 Серый кварцевый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый кварцевый M.429.S01.jpg","sha256":"99ecf973b2e32984efb026887516cfaa7ac0b1d64ddf9ed6921180331faf9661","expected_size_bytes":163437},"4a344ee5-697a-5700-b9d1-94997fff44ab":{"article":"LNEDS08M.430.S01","material_id":"8dbb8e76-a325-5943-b047-22dff27ecf0e","name":"M.430.S01 Бежевый галечный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый галечный M.430.S01.jpg","sha256":"52fe1a01325305792f78e7b70aad205f8631b83a3c727532c74041c80074f2c8","expected_size_bytes":163437},"0b6b9f36-579b-57d5-8274-f515ad737719":{"article":"LNEDS08M.431.S01","material_id":"2bc1a5eb-633f-5830-81c9-88de5d4883d1","name":"M.431.S01 Бежевый древесный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый древесный M.431.S01.jpg","sha256":"ebf364ddd198853b6920e1eb9fbcfdc3b8c36d0a9d5d78c0940388925ec9cc9f","expected_size_bytes":163437},"11c26ee8-9fe6-57d7-a9ce-5c57ce56cc49":{"article":"LNEDS08M.435.S01","material_id":"d1265277-7f5e-543e-9226-a00469885bc1","name":"М.435.S01 Серый бетонный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый бетонный М.435.S01.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"ae21e424-55ec-5cf8-8250-47c292f2bd08":{"article":"LNEDS08M.435.S03","material_id":"3726180a-5355-568c-9f6e-03eec28e9847","name":"М.435.S03 Серый бетонный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\М.435.S03.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"3be6998c-6183-561e-9d75-c35cd136a25d":{"article":"LNEDS08M.435.W01","material_id":"fe05e6ee-ef70-5f54-8e10-69719a8891f2","name":"М.435.W01 Серый бетонный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый бетонный М.435.W01.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"b0e125b0-cfee-584a-8c73-a24c087702df":{"article":"LNEDS08M.518.S01","material_id":"cbce72db-3675-5d95-8eca-9dd876b7b239","name":"M.518.S01 Коричневый мускатный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Коричневый мускатный M.518.S01.jpg","sha256":"d3c2e8b1b730d53a2f90371cca3df93ddd8a806bcbd42b2c240dca345b4d4b77","expected_size_bytes":163437},"2b7f4f32-2042-5cbd-9ecf-b60903c6ec4d":{"article":"LNEDS08M.600.S01","material_id":"e9e87a4f-15f9-531b-9ac3-0da0b3dadaf6","name":"M.600.S01 Серый  мостовой","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый мостовой M.600.S01.jpg","sha256":"78f3e538bac05b9e62766c7379d1d50a795c9eca1d14389823b5c3ce19f9a6d1","expected_size_bytes":163436},"d27ddbcf-6374-51d1-97c9-0892c92f3cea":{"article":"LNEDS08M.601.S01","material_id":"db3ac7b8-d7fc-58e4-abe6-e405104c3b30","name":"M.601.S01 Зеленый чайный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый чайный M.601.S01.jpg","sha256":"054d709663b3ecbdb1f38a1a91801c4f15387db8150f3f424008a173989c4f41","expected_size_bytes":163438},"f54ca5bf-e4e8-54e8-a245-fb6291033418":{"article":"LNEDS08M.602.S01","material_id":"95f58177-ab01-54d7-bc14-e0811052516f","name":"M.602.S01 Зеленый буковый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый буковый M.602.S01.jpg","sha256":"fcb5c816a24f34e5535f6f51953f5f46b7f16ce89a6f963c66f4f04f34be3d62","expected_size_bytes":163437},"91025ef3-6a74-5235-b9fc-fe9097d9d123":{"article":"LNEDS08M.603.S01","material_id":"26b7f603-dcb4-561a-a6ce-0206b1a9f159","name":"M.603.S01 Зеленый тростниковый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый тростниковый M.603.S01.jpg","sha256":"31383464de63c44fbc6a02e2d3f03f9c7f9149460d6410d307f2d68b7c00a159","expected_size_bytes":163437},"85349b96-6339-5b19-b0d8-77ea0afd5bf3":{"article":"LNEDS08M.604.S01","material_id":"4e2666b3-8b43-592d-bff3-b57afc10c5ec","name":"M.604.S01 Зеленый еловый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый еловый M.604.S01.jpg","sha256":"27d6a69b432950b7424a9d79d0d00bef2474abde946ba82afc263b27342e5b75","expected_size_bytes":163437},"4be1b756-8eab-5c08-b5d9-b29bd1c52a00":{"article":"LNEDS08M.605.S01","material_id":"72262003-b2a7-510f-aac9-f19d5ab86451","name":"M.605.S01 Зеленый мятный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый мятный M.605.S01.jpg","sha256":"d554f884acdc8b5110bb7462894070ef21d98b52ccfbadb702072ce7e0df576e","expected_size_bytes":9531},"72fdeecf-879d-5389-9797-3b67843672c5":{"article":"LNEDS08M.606.S01","material_id":"a2bcb6c4-3d2d-5043-b3cc-782c94d225ce","name":"M.606.S01 Зеленый ментоловый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый ментоловый M.606.S01.jpg","sha256":"953e7be9a84b283fd2d28e56082ecb90014a5e1f0e30e851ec55019411db2fe8","expected_size_bytes":16054},"cbf576f3-3858-596f-8fdc-ef953a35dd1e":{"article":"LNEDS08M.607.S01","material_id":"9e536cfd-aa70-5cbf-8806-1d393bb4beed","name":"M.607.S01 Зеленый ивовый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый ивовый M.607.S01.jpg","sha256":"dca2ad079f88f83d53109b09359e466b34814b9d2c0587d8f87d852c9da029f4","expected_size_bytes":9533},"a879910b-d50c-52d4-b142-8ce31aa75335":{"article":"LNEDS08M.608.S01","material_id":"7724c50d-7c08-5589-a9c2-e93fb423ae79","name":"M.608.S01 Голубой морской","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Голубой морской M.608.S01.jpg","sha256":"a56b1d80e9e482f40b7265f7ca48424d6337dad213dfdef631784d51796a6bc6","expected_size_bytes":634},"f6b1d75f-4261-5309-8415-709cb24773a7":{"article":"LNEDS08M.700.S01","material_id":"dcc7a954-5564-5f8e-8324-68ba49423393","name":"M.700.S01 Розовый телесный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый телесный M.700.S01.jpg","sha256":"0880b22791c1c4573890fe10f3469e186f1756cd74f6684e5e0217aa2f0cc588","expected_size_bytes":592739},"579a34f8-0c70-52f5-a21d-048bd0938dff":{"article":"LNEDS08M.701.S01","material_id":"04286985-bbfd-5a54-a316-6aa842874eb6","name":"M.701.S01 Розовый светозарный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый светозарный M.701.S01.jpg","sha256":"d32284084bbc89753c0aa7ddca60bad038dced2b8c7ed7eb08c5082040598871","expected_size_bytes":7632},"a8e720c5-b551-5289-ac6c-be60c762f6a3":{"article":"LNEDS08M.702.S01","material_id":"1971937b-a757-506f-bc95-74662eda5fc9","name":"M.702.S01 Оранжевый цитрусовый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый цитрусовый M.702.S01.jpg","sha256":"40f64b83315ad4499a2c8b426bc9cea0cc132b662fb914ac5d9fc7c2645db77f","expected_size_bytes":593155},"8b1209b6-2366-51f2-9bff-517f2709e553":{"article":"LNEDS08M.703.S01","material_id":"cf1b6737-df89-553b-99b4-3d6d60ff223a","name":"M.703.S01 Оранжевый коралловый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый коралловый M.703.S01.jpg","sha256":"dce7811b3db14bae3af5a6944c63fb79973a796d155e4d9e18bc5186ea112c2d","expected_size_bytes":593004},"ca17f594-baeb-5804-8c1c-3947e603d2e4":{"article":"LNEDS08M.704.S01","material_id":"06475524-8327-5d46-9e2c-7b4d03c534bb","name":"M.704.S01 Оранжевый огненный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый огненный M.704.S01.jpg","sha256":"7b2fdf7b17c0457412ff46036e6c16d8570c6f76b33a26ddb46494f0764db512","expected_size_bytes":593128},"9abadf76-3eed-5160-8fb7-fce4cbce8de2":{"article":"LNEDS08M.705.S01","material_id":"101c5565-cd03-5ab5-8c40-7fb1373aaf9d","name":"M.705.S01 Розовый маревый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый маревый M.705.S01.jpg","sha256":"b8de1c4c6f0a8348fad38e034324e8567504ddb6a3926d5dc46d4005e7ee9142","expected_size_bytes":269580},"066fa0df-3e87-564a-9018-3b78413387ce":{"article":"LNEDS08M.706.S01","material_id":"97f2e938-b391-5d75-8e33-063f4bdc4721","name":"M.706.S01 Фиолетовый зимний","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Фиолетовый зимний M.706.S01.jpg","sha256":"56bfe96fe5fd971fa796c6fa9274e1f4f3417aa4d50e872f9badab3261b2775b","expected_size_bytes":12875},"5f9d47ff-54db-5f7b-b326-b22b32b63a81":{"article":"LNEDS08M.707.S01","material_id":"9b1c309f-f53b-588a-a0fe-dbafd7cc56ac","name":"M.707.S01 Терракотовый ореховый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Терракотовый ореховый M.707.S01.jpg","sha256":"f33c9bc8bb843c63d1cf857e676858d1a7ef7e3bf333ad9d4b089fcb2bcd8d2a","expected_size_bytes":282779},"beb18788-95a1-5754-bade-15cfa20742a5":{"article":"LNEDS08M.708.S01","material_id":"cab7518a-f62a-5eff-97b1-aa11a9a58c1f","name":"M.708.S01 Каштановый чайный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Каштановый чайный M.708.S01.jpg","sha256":"1915c12adb1afccb50274818eb7e27b0039a4e20dbcc107192267906b08210a0","expected_size_bytes":662},"ca9214f3-c139-5207-865c-91b0042d65ff":{"article":"LNEDS08M.709.S01","material_id":"517968fb-c9a4-5aba-9282-c107c1718cd6","name":"M.709.S01 Розовый древесный","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый древесный M.709.S01.jpg","sha256":"03bf4c1037335e55f8fe2468250ac1402c0799d0637669b2f6fb22e4657af8f4","expected_size_bytes":594},"27271354-0bad-5fb1-895b-fb6264a1a76f":{"article":"LNEDS08M.900.S01","material_id":"1fd0822a-0baa-5aa8-8072-a302b149bb47","name":"M.900.S01 Черный шунгитовый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Черный шунгитовый M.900.S01.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"1bf5f2fc-7f32-5c17-8186-8f491b6b662c":{"article":"LNEDS08M.900.S03","material_id":"35575bc3-72da-5c28-a9e2-e44ef8bf7713","name":"M.900.S03 Черный шунгитовый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.900.S03.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"f2b5114b-e68d-5a3c-b105-67b2fafd7aca":{"article":"LNEDS08M.900.W01","material_id":"34f90042-0f8a-5324-a586-de272c2a07d7","name":"M.900.W01 Черный шунгитовый","thickness":8,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Черный шунгитовый M.900.W01.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"5b3cbf18-454b-5c0d-a8fa-c811b6f421d7":{"article":"LNEDS10D.300.W01","material_id":"9e7259ec-1e37-56de-a983-1292d43202a6","name":"D.300.W01 Орех Ставропольский ванильный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.300.W01.jpg","sha256":"314d1ac51c7e7f54af768209eba18ce933a7692e02fda6b494919daa14b49faf"},"e94a28cf-50d3-59b0-9141-ddfcdc35f92d":{"article":"LNEDS10D.301.W04","material_id":"15bf7b28-d325-5ccc-8717-c30549975d36","name":"D.301.W04 Дуб Уральский ячменный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.301.W04.jpg","sha256":"b4364c9b4e8b6ab4a4dc7f31d43317bbf9cfc784584079942f9b060d504bb9ee"},"2de84300-d9f8-5360-b6b0-126f4e9de4af":{"article":"LNEDS10D.302.W04","material_id":"fa94f9a4-f5be-5a72-9f0f-d33f0f8510d3","name":"D.302.W04 Дуб Уральский какао","thickness":10,"length":2800,"width":2070,"relative_path":"D.302 W04.png","sha256":"5b0b13fecb9953a02a83adc3d6af9e12229f8c6df3bccb2c3a0b364a13aff39b"},"d7bfb2ba-2b0c-5da8-be04-35c506cedcb8":{"article":"LNEDS10D.303.W04","material_id":"48be7ac5-0e54-5340-bfa7-0445f077855b","name":"D.303.W04 Дуб Астраханский белёный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.303.W04.jpg","sha256":"ff0acf3559d90d87f4849dab843aabedb6d4fe091c715248a179bafed52558ce"},"ae46aa24-cd99-5c5d-98de-20e16d786f6f":{"article":"LNEDS10D.304.W04","material_id":"597c72f3-c4f0-5a72-923e-b8f1d3c63a10","name":"D.304.W04 Дуб Астраханский ржаной","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.304.W04.jpg","sha256":"0e818c01c7c99702d14ca2c508ec27751eeb050335840b80f403053e16403c53"},"7a2144a2-7ee1-5947-9155-a76424d18bbc":{"article":"LNEDS10D.305.W01","material_id":"4ea4c23a-f986-5bd8-9016-21c139984a2f","name":"D.305.W01 Ясень Тверской льняной","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.305.W01.jpg","sha256":"a186ce6878bff9416f42f3122127717557ff38d7cbb36341643d78ca7ded44c1"},"12c1cdf7-24fc-568d-9c6b-a6fd76735bbe":{"article":"LNEDS10D.306.W01","material_id":"a2709b00-367f-5855-a9d5-223aeb264eaa","name":"D.306.W01 Ясень Тверской ржаной","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.306.W01.jpg","sha256":"5f596a043b33982bf13a5555c0ce6b4d54f7926b4192bdb2de6cd0744d8aeef2"},"c73d60aa-2915-5eac-ba2b-61ce77d65432":{"article":"LNEDS10D.307.W01","material_id":"a19ab016-f5e8-5c28-855b-5c354372cc8d","name":"D.307.W01 Орех Ставропольский дымчатый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.307.W01.jpg","sha256":"fd9374220abb0b3072693ecb7203e038dc5dbd619a656a99d3e09c50480e802b"},"104c7766-43fe-5bc7-b06f-8181f9589560":{"article":"LNEDS10D.308.W04","material_id":"55cbe724-b010-5959-90f2-947f45657cae","name":"D.308.W04 Дуб Ладожский ржаной","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.308.W04.jpg","sha256":"4667d275479892b205dd7a64dd872804fd4e28daed731f1185667d4f46f1b120"},"88c2f5b4-6fda-52ed-a86c-6982b20c1559":{"article":"LNEDS10D.309.S01","material_id":"669ecf10-6d15-5749-b376-6e0213dc494e","name":"D.309.S01 Дуб Елецкий гречишный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.309.S01.jpg","sha256":"2e582bfe607c1ed0255cc89b46435d8441f130dd05239059b6da386140aa5b6f"},"696661ec-2da8-5f5e-935c-3931205bd686":{"article":"LNEDS10D.310.S01","material_id":"a35bae4e-1e4f-54d6-9add-b93a2d623047","name":"D.310.S01 Бук Калининградский гречишный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.310.S01.jpg","sha256":"09626aeb8d8e69cf6c332e89005d9d753312e961028541abbb0dcc5080f5fc4f"},"bbfcee12-77da-53c2-b0c7-9174ab091dcf":{"article":"LNEDS10D.311.W01","material_id":"d99af2ab-b3af-5c0f-b604-43a8f21cb32a","name":"D.311.W01 Вяз Ирбитский дымчатый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.311.W01.jpg","sha256":"e984c6cf8407ab390a191932b639a618d404e2042b32b8fce5838c86ea598221"},"528c2ffa-0575-5f50-a8e8-be79f5c71366":{"article":"LNEDS10D.312.W01","material_id":"36ff4084-530e-5a1a-bfab-8a81f3ec8176","name":"D.312.W01 Лиственница Байкальская пшеничная","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.312.W01.jpg","sha256":"6119c6744f1d997e9e9ba953ba92291d1a2fb55561ab994220d890a6f4b5f5ea"},"282e7057-6e67-5d45-8f2e-cbf9f1d71269":{"article":"LNEDS10D.313.S01","material_id":"67eb96b8-9ef7-5d27-afca-0d4db054eb7f","name":"D.313.S01 Каштан Черноморский мокко","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.313.S01.jpg","sha256":"af8e7ca03f51629a8b817db0390f5e0759f115d586663e3d1bd08a242fff0d48"},"86605005-c5b8-5aa9-bf92-8b0b270c0d43":{"article":"LNEDS10D.314.W01","material_id":"081db305-bf61-5933-8baf-b7c2a66b5e14","name":"D.314.W01 Каштан Адыгейский пшеничный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.314.W01.jpg","sha256":"c8af38337ccb5e5287b654dcde0b59dfb6ca782e3641ef3fcd69db8e103bf86c"},"90775365-beb1-5aec-aae4-694cfe6b4404":{"article":"LNEDS10D.315.S01","material_id":"7ead366d-3b2c-55bd-8da1-3d8da4d6bc6e","name":"D.315.S01 Каштан Краснодарский гречишный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.315.S01.jpg","sha256":"a557847b1ccccf6b1c56dd75d5a88dd34aa6a4116d67d0eba76f5a14e7e52101"},"e0dcb88c-314e-500c-899d-020b9c458891":{"article":"LNEDS10D.316.W01","material_id":"a9e29316-a5b1-5299-8ada-ec94367c84dc","name":"D.316.W01 Дуб Владикавказский пшеничный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.316.W01.jpg","sha256":"4a8464b23858c9ba866c9615cd2d6f6f93a071cffdf201f013033c9697789121"},"90622c1d-85c0-55ed-9876-a761280b2261":{"article":"LNEDS10D.317.S01","material_id":"3932e781-dbd5-5892-8cfa-7578c7bea90c","name":"D.317.S01 Дуб Елецкий пшеничный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.317.S01.jpg","sha256":"db62b44ec2c612332939196df88b4014959bc0d59fb4e928fee327c53e87b20e"},"96c19fb8-48a0-53e9-8294-2e033118755c":{"article":"LNEDS10D.318.S01","material_id":"97747990-2cf0-55f6-9858-536bd4611df0","name":"D.318.S01 Дуб Печорский ячменный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.318.S01.jpg","sha256":"c8aa4da429e05070468527b47a2831a534a1718554bdf7a46d5b5a2e8f106efe"},"1966d061-703f-5707-9199-b98d9d829d4b":{"article":"LNEDS10D.321.S01","material_id":"ed489a64-f2cb-5ed9-b286-51b2b029d2e1","name":"D.321.S01 Бук  Калининградский мокко","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.321.S01.jpg","sha256":"e784ae0f15d3c58e2b9d758ae0501b36311a883448a8497e76753ffba6a2a5d7"},"bc11b6c2-4747-5aa8-933a-ef25a203ce5f":{"article":"LNEDS10D.332.W01","material_id":"8c1128d2-a43b-5089-b405-2fcd07b42a55","name":"D.332.W01 Сосна Выборгская глиняная","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.332.W01.jpg","sha256":"e84a5a6374b401fd6bd041327d13f108bea4e79e7168f76b12c631e3244ece56"},"eea07168-739f-597a-8c5e-9b0e1c6dfe51":{"article":"LNEDS10D.333.S01","material_id":"c13e6ca9-2c8b-5393-8d27-200240d2ec8c","name":"D.333.S01 Яблоня Кубанская снежная","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.333.S01.jpg","sha256":"fc9d478b251ece1b4ecb4f40e94d833d35474846f9c9bb838e361fc22d307c5b"},"c7e8da6e-cf05-52b8-bf1e-e94cd98f9653":{"article":"LNEDS10D.339.F02","material_id":"e4863c40-c225-55c0-abd3-ca555b2f75e0","name":"D.339.F02 Сосна Мурманская снежная","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.339.F02.jpg","sha256":"b525524ddb435cdd22291662494b173d6dff352db78d19c49ba837cb2d7da951"},"b4b0c774-248c-563a-b7fd-ba2a1b62499b":{"article":"LNEDS10D.340.S01","material_id":"78b390ed-7e85-5668-a188-e0eb534ea1b2","name":"D.340.S01 Магнолия Курильская ванильная","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.340.S01.jpg","sha256":"7ca240d76cf1bf0c5209fd01a6341f76f0f89cb4452b9299a3e586a6a3a5deb2"},"7087242e-6357-5bbc-a2e1-13c244dfce21":{"article":"LNEDS10D.341.W01","material_id":"fde07def-cabe-57f7-972f-0569183986f9","name":"D.341.W01 Дуб Коломенский молочный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.341.W01.jpg","sha256":"128d1059f337ab081f315de8528d5600ac6094d0b80ec0ae09cf14034ea0c7b4"},"f80dbd03-e0a2-597c-8511-cc28d7c17a35":{"article":"LNEDS10D.343.W04","material_id":"a199b535-0962-53b5-8197-566a530f40d2","name":"D.343.W04 Дуб Суздальский молочный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.343.W04.jpg","sha256":"2337da575abb18896fe496d959d8df135f2707e26c3eb040e7003f1371f7112c"},"16ea65df-9995-5f39-a4d7-496f26db508d":{"article":"LNEDS10D.348.W04","material_id":"63ed940f-6f21-5376-90ab-86e867628fd2","name":"D.348.W04 Дуб Никольский белёный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.348.W04.jpg","sha256":"2c66e51aa1c3259fd809d7f6b83fecfe3e2a399ab1bebb6b0be70b66d6f6ac69"},"2aecd4bd-e2b8-5c93-b71e-6d7601d707ac":{"article":"LNEDS10D.349.W01","material_id":"30ff2219-60b6-53ab-bfff-3e237cca6276","name":"D.349.W01 Тик Белогорский дымчатый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.349.W01.jpg","sha256":"a7e8b78039a650ac0c7c6bec5c120bb0a27ae1a346607dbd00d91641239ba1c6"},"72025d97-0207-5ac9-8d33-fffd4a527556":{"article":"LNEDS10D.401.F02","material_id":"16a57b02-e7c6-50c8-91dc-137b4003d4b1","name":"D.401.F02 Орех Ростовский платиновый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.401.F02.jpg","sha256":"4baf2857d30ba4a432be8e9f529160ae0003c550159534d9dab301be75e60b05"},"0f67474d-3420-512c-8390-ab66365827bf":{"article":"LNEDS10D.402.W01","material_id":"4d546f3b-6953-5089-9b86-4f5931735ab2","name":"D.402.W01 Кедр Енисейский дымчатый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.402.W01.jpg","sha256":"f6c7475adbf10dd21ab45df8adb20360bf2a8f6e97f4e635a331d49c0933bd23"},"36fd0ee0-174f-5940-b07f-8732c668e216":{"article":"LNEDS10D.403.S01","material_id":"29661ab2-b57f-5058-9314-7e25309f18d2","name":"D.403.S01 Дуб Елецкий дымчатый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.403.S01.jpg","sha256":"ea00bdfc02095f2f3f79e58d0d548af024bc737141ad24ce688d75b514fb28a8"},"7c9ea073-2e4a-5954-8991-ea3b50dddd11":{"article":"LNEDS10D.408.W04","material_id":"db094671-61ea-5e35-a7c3-e6a19b6f4ca3","name":"D.408.W04 Дуб Муромский какао","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.408.W04.jpg","sha256":"95fcfbd2e19f52e97f1450f3ccb4a5332a9a02397f47abb42bb43969e7f8a2fd"},"251b5034-3fd3-5dce-b1ce-0b99b2470433":{"article":"LNEDS10D.409.W04","material_id":"be1c42cc-21a8-5130-a5ad-ed1bbd58b1d1","name":"D.409.W04 Дуб Подмосковный снежный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.409.W04.jpg","sha256":"073d9facc1dc876909e60faa42c11b7ea7ae85812df783a0db4e579687c4baf5"},"6ff8d1e0-cd06-5c06-8420-8593ff6dc5e1":{"article":"LNEDS10D.433.W01","material_id":"90e30676-3e96-5322-bdfd-6ecab21e7929","name":"D.433.W01 Сосна Выборгская ванильная","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.433.W01.jpg","sha256":"ee3e7b1e818e8686504e457fef4dc82b1c02198be6a8dfd5dd13a97442939fc2"},"8eae101b-563b-5b17-865b-354011f421a3":{"article":"LNEDS10D.500.S01","material_id":"b957c6e5-bc87-5d73-aaa8-c6121ee1ef08","name":"D.500.S01 Орех Ростовский гречишный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.500.S01.jpg","sha256":"7ae3d9610ebf9cf3a14e088e967c05957b9a6026a3b1ff3a936533d25703b18e"},"ff31b6c7-2f45-5cd1-bf58-e5652c47d7a5":{"article":"LNEDS10D.501.F02","material_id":"25db20b5-17b6-5439-9bd3-2cdb15e3cea1","name":"D.501.F02 Дуб Волгоградский лакричный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.501.F02.jpg","sha256":"22c0badddbd40946ec16f3d82707f2ca60274eb8e39fd17fa69abe6daa12add9"},"801d61b3-86d6-5c9e-af85-2ed814447a9f":{"article":"LNEDS10D.502.W01","material_id":"6b30adca-19ad-57e8-b812-d474a3270b6c","name":"D.502.W01 Ясень Тверской лакричный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.502.W01.jpg","sha256":"769e549284b8436694f0ac0fca3683163e559c50d3b062d92829c55930301156"},"34eca8d6-ab3e-59a3-8f11-83de25d6e3da":{"article":"LNEDS10D.503.F02","material_id":"6a9a1a28-6cfa-5b58-a662-21cb62517797","name":"D.503.F02 Ель Дагестанская шоколадная","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.503.F02.jpg","sha256":"6c07e6e6070ee3a440091c3c021039c381b38831032cb1b94842374b47d6db84"},"5c62e469-692c-5782-9f8b-f66902f758b4":{"article":"LNEDS10D.504.S01","material_id":"d5fbf103-1e59-5ca5-854f-a70ee9c89ddc","name":"D.504.S01 Каштан Черноморский шоколадный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.504.S01.jpg","sha256":"59f293d667cb96b1161caf03efa39bdd2d78c68944b9b75c2a6c31cd07981746"},"b10ce127-adbe-5497-9b4b-ba72cb73bddf":{"article":"LNEDS10D.505.W01","material_id":"f9967e98-97f5-5796-839d-26ed60b0ed33","name":"D.505.W01 Каштан Поволжский шоколадный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.505.W01.jpg","sha256":"daea603612b6dcc3eab4be12396a97fb50ae2f88a274018e60c24e1fda9e4a3a"},"6f297d44-ad5a-5e4f-b3df-a93ed298b43b":{"article":"LNEDS10D.506.W04","material_id":"03dea1ff-f892-5619-9175-49b38286f7bd","name":"D.506.W04 Дуб Старооскольский гречишный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.506.W04.jpg","sha256":"29ca04f53a5ecb55c6300b4a09797afdc7a6d3189a3840e0e8388ab2d475ad9b"},"7fae797b-46d6-51e4-ac1c-77a127438c00":{"article":"LNEDS10D.507.S01","material_id":"e9cee0ae-ed85-5ada-9fd2-43fd135f0358","name":"D.507.S01 Орех Светлоградский какао","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.507.S01.jpg","sha256":"761e99ebade02a33b48cd4d523b888c64eac9538c9d7d79feb066129ce0d974e"},"c5c89b4b-8e6c-5b5f-b09b-351ad4703ede":{"article":"LNEDS10D.512.W04","material_id":"5a15dd93-1dbc-56ee-b51b-9dcf49ecf276","name":"D.512.W04 Дуб Казанский глиняный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.512.W04.jpg","sha256":"1ca0867a54b60bf30bd8f6e0f52d1fd5f907ebe5c283419829c27b3eb535ff23"},"35f7a0cf-4f9b-50b9-acb0-cb25cc026f33":{"article":"LNEDS10D.513.S01","material_id":"1a911eec-6b6b-5b7f-802c-657e0c92c342","name":"D.513.S01 Дуб Печорский кофейный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.513.S01.jpg","sha256":"9c5db62216e12a87fb5f40af9f1ec7fde35f6762ddc1f7ed8a96754361dfa2a2"},"dc7b3f57-e554-5d9c-9317-bdf3bae3701e":{"article":"LNEDS10D.514.W04","material_id":"6fb2a784-2f6d-57af-8272-87b108290d00","name":"D.514.W04 Дуб Владимирский ржаной","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.514.W04.jpg","sha256":"9b07d6fc520008b09c993f1ac4d1101da81f02ed68b616a9092f19f71de3bbda"},"d596702b-9d19-5574-833e-9c118a10e796":{"article":"LNEDS10D.516.W04","material_id":"b251e139-8c0d-53bd-9aab-bb5a63386ee5","name":"D.516.W04 Дуб Савинский шоколадный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.516.W04.jpg","sha256":"a47fcdd88a2398555abc3031a295b418777b5419dc89e59dd956a7b932b71dc0"},"8e9ac99d-1788-557e-a388-93f09ce30b6f":{"article":"LNEDS10D.517.W04","material_id":"530401ad-35cd-5cfe-9e73-0b5969ca243d","name":"D.517.W04 Дуб Муромский глиняный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.517.W04.jpg","sha256":"6813fb0ad8ec3a1f0ea0238adb19334fefa9cae8b4d75e53eee3fe9d380c2edd"},"05a60552-0611-5b07-93f9-23905ff83a5f":{"article":"LNEDS10D.519.S01","material_id":"616ca52a-a002-5a62-8d24-b39a3e3b00ac","name":"D.519.S01 Орех Ростовский глиняный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.519.S01.jpg","sha256":"824b3103b5f73e57016802d4f4889e373ba707601deacf01859d94cd71c8b2c0"},"fb539390-72d9-5c3d-9632-c5d6ec7787b5":{"article":"LNEDS10D.520.W04","material_id":"303f4b08-d63a-534d-a40a-b88b2b1d73ac","name":"D.520.W04 Дуб Уральский гречишный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.520.W04.jpg","sha256":"e9745e62ae18bd7147751bb1c9e3f51f25f4dba222de277de6b51f77fa4c6fb5"},"2143046b-49c5-58b7-b75b-88d33c73c838":{"article":"LNEDS10D.522.W04","material_id":"b2a12c0b-bbfa-575b-b8e6-f4877b19a8d2","name":"D.522.W04 Дуб Орский никелевый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.522.W04.jpg","sha256":"bab282d5dd096e08bc5d99c6eb83ee3a63b70c86f7b4933480669afc8ea0667a"},"1edb3548-1255-5181-b67f-da2df3691ddf":{"article":"LNEDS10D.523.W01","material_id":"a8d8c486-a7c1-57c0-bb83-6812682ff68b","name":"D.523.W01 Каштан Поволжский глиняный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.523.W01.jpg","sha256":"bc34861289f097d8b61e7a1fe3c1ffe73a2e44c0fba96f05cba6578a25a5cbfa"},"58bd3ec7-4b0e-5164-94b5-cce2b108299c":{"article":"LNEDS10D.524.S01","material_id":"6c1e0bf1-2cbf-5ece-850f-b369ef546baf","name":"D.524.S01 Орех Ставропольский какао","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.524.S01.jpg","sha256":"2023e9d6dcef310eedb78eb60c3b7648806464624d256b07732a67404eb1b9ec"},"2b25a894-26df-51f1-80c4-542aea551a1a":{"article":"LNEDS10F.323.T01","material_id":"59ab5667-b2fd-527d-a832-0541ef15797f","name":"F.323.T01 Мережка Московская льняная","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.323.T01.jpg","sha256":"e732de9169ef2c519bfc834fd6d45beee82e93eba2122aa1ae5817d3c78231f3"},"8bec3913-124d-5c3b-859d-577676840474":{"article":"LNEDS10F.324.T01","material_id":"08fc7985-3c86-5964-a3aa-d8db90fe4c49","name":"F.324.T01 Лён Тверской молочный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.324.T01.jpg","sha256":"467b09397f1a975cdb92ed2cac88e2df8bc8bcea734d65688c4cae4a9ec5b6e2"},"63de52ba-eda1-5dd2-ae4c-79baa3210739":{"article":"LNEDS10F.336.M01","material_id":"6e186bc6-e33d-5545-8b44-6792c780b50d","name":"F.336.M01 Латунь Барнаульская сатинированная","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.336.M01.jpg","sha256":"a294ca151fb6b62bb218e8b452dd38bede2d112b8f26cab2679d8ba37f045e81"},"8b690c9e-04cf-5549-bdce-160829b13c3e":{"article":"LNEDS10F.337.S02","material_id":"33339b89-e354-50a2-adcb-91c33dfb3e84","name":"F.337.S02 Монисто Марийское бронзовое","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.337.S02.jpg","sha256":"5893657ceb1df562d02baabb04398f145574cef7c9b75e09dd8b5e8cdf258bcd","expected_size_bytes":5754411},"5871c405-16a5-528e-ab55-911efd1f9ac1":{"article":"LNEDS10F.345.F02","material_id":"6e734cd7-864e-5829-b688-225e6fb016f1","name":"F.345.F02 Кварц Петрозаводский дымчатый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Кварц Петрозаводский дымчатый F.345.F02.jpg","sha256":"c78be591af15cf41b78cc72d1f4d8a5751ed3f2e90743f135f69714b1a1c35bd"},"5acaf964-8153-5a5c-8617-8185426aa2d8":{"article":"LNEDS10F.346.M01","material_id":"1dfd4169-bf25-57f2-b44c-fc1a7bb38033","name":"F.346.M01 Золото Амурское белое","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.346.M01.jpg","sha256":"3870f07350540dc921f9c435840a2e0364828e7a68da3e7fc41691ec71996e24"},"ffaef341-d6e1-5ee4-92d0-9a3a4aa8886b":{"article":"LNEDS10F.347.M01","material_id":"63978aa1-7db8-5efb-9631-d2c1c0e8a87a","name":"F.347.M01 Золото Амурское розовое","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.347.M01.jpg","sha256":"d35f4bb9ddc5ea1edcbd577af54976eccbd72df87f33e5e7604e6ac3bd28cdcb"},"131ce1e5-9450-5af2-8cb2-9a7fb754c1f9":{"article":"LNEDS10F.400.M01","material_id":"d31cc69a-6bd9-51c5-b466-6df96a203d95","name":"F.400.M01 Серебро Чукотское черное","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.400.M01.jpg","sha256":"54d81582c8c29f75a02442b2316dd824bc03aaa9755a39ed240250e9cb25fdc8"},"aaa989fb-e16c-5cb1-b629-d6beeff20191":{"article":"LNEDS10F.404.T01","material_id":"f8c8ec37-a1bb-5c5f-8b45-f1490b2c3068","name":"F.404.T01 Лён Тверской серый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.404.T01.jpg","sha256":"39325042e4482d249aa2329326184aaf6c079db52c127b55856e9192f9d7af51"},"c0ed15f0-998a-5b42-be28-2800b06dc4a7":{"article":"LNEDS10F.405.M01","material_id":"3618bd0d-377a-5570-bb71-c0258d90deef","name":"F.405.M01 Серебро Чукотское дымчатое","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.405.M01.jpg","sha256":"28b8a57db0bc6fb520cde0fd113f29aaeb77fd4601dcea76eaaf41dc428a7950"},"3f74480b-db2a-5f2e-86a5-6da0cb1a1aca":{"article":"LNEDS10F.406.F02","material_id":"3b7dbb23-affb-5ed6-ad7f-9e20dcc5b548","name":"F.406.F02 Бетон Норильский угольный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.406.F02.jpg","sha256":"b87afdfc989f076a2c70878427be991c8cab3ed6b63fbdf573b8c42dda53c0a8"},"65517c9a-2258-50dd-9a10-982b7fd58bd3":{"article":"LNEDS10F.410.F02","material_id":"57ead8b8-b00a-585e-ba01-ddb78bd4e708","name":"F.410.F02 Известняк Ленинградский дымчатый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.410.F02.jpg","sha256":"4986dc4a258f30efc27d37c224a9bc01aae4e9a89df5fe128fd450501fa66f99"},"05fba0da-ce05-52b8-a3b3-b0ec041cc1da":{"article":"LNEDS10F.412.F02","material_id":"80bb7496-da74-5bb9-bb76-d7d7706b66f2","name":"F.412.F02 Алебастр Павловский серебристый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.412.F02.jpg","sha256":"3e0e6ecc1b8289d639dfe0abf46dff9ab0b1d5245caf7ea356ac9055e5895d25"},"25222a6b-0f21-5eb1-aa45-415cf40b4ddb":{"article":"LNEDS10F.413.F01","material_id":"ebcc6167-df76-587f-9b60-9d3133abd903","name":"F.413.F01 Сплав Белгородский светлый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.413.F01.jpg","sha256":"01883091a612ed3055f6fee0d7c450ad8ee7125cab0c845eb176ad75ae52f687"},"f24a54ab-b155-58e0-af51-297db18808a8":{"article":"LNEDS10F.414.F01","material_id":"60d5c535-5a9f-5fb6-afe2-360c6cd438e6","name":"F.414.F01 Сплав Белгородский темный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.414.F01.jpg","sha256":"ed28afb044e8870376f744a5c64ddc75420ea7ddbd194e2816b45c46ede86cbe"},"03869343-b33b-52c1-8527-2109eb952c45":{"article":"LNEDS10F.416.F02","material_id":"77797490-55bf-5c3a-8648-10b716e233ea","name":"F.416.F02 Сланец Алтайский снежный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.416.F02.jpg","sha256":"a152e6af5fc0dd0249854c246f73ec979cbc10cfc87adea7c01be056a6190984"},"57f0c981-270b-5278-ab1b-41eff6cbffbd":{"article":"LNEDS10F.417.F02","material_id":"fb57bb4b-4317-5dca-a498-665978f3e1a4","name":"F.417.F02 Сланец Алтайский смоляной","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.417.F02.jpg","sha256":"a8612acec731294fb5ada090955d5dd1bb4d11283db767d88f9d7f5d4c9861c7"},"c3953bc5-299a-5cf6-8dd3-b92e7e476b59":{"article":"LNEDS10F.434.F01","material_id":"90cefbca-3ba0-5a27-b51c-2b97703a4153","name":"F.434.F01 Цемент Вятский туманный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.434.F01.jpg","sha256":"0aa23c9c59f6973dac5647b8da3153a8790101da800f5df2e8fff28845c1b036"},"b9662b93-a038-556f-b554-1835aebcbdee":{"article":"LNEDS10M.100.S01","material_id":"cbf01e13-e840-5a85-8d79-e324fc24ad25","name":"M.100.S01 Белый воздушный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.100.S01.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"7818c22c-0fbc-5861-b59b-4bbdf0fc774f":{"article":"LNEDS10M.100.S02","material_id":"f45d3a01-c897-59ea-b873-d3bc5d3e33d2","name":"M.100.S02 Белый воздушный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый воздушный M.100.S02.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"8b2465e7-6d1a-5d07-bcac-3cff0aa98ef7":{"article":"LNEDS10M.100.S03","material_id":"898607e1-2ee9-5873-bd3c-d47284294a3c","name":"M.100.S03 Белый воздушный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый воздушный M.100.S03.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"6e34a908-ef2d-5452-9a2d-b0a8c4351155":{"article":"LNEDS10M.101.S01","material_id":"f65a0fa8-8eec-5a6c-8cfc-f20e76caaf65","name":"M.101.S01 Белый снежный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.101.S01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"6676007f-e970-5740-bb11-4e99320f34df":{"article":"LNEDS10M.101.S03","material_id":"5efa705c-7ffb-5187-b43d-2aada9158bb0","name":"M.101.S03 Белый снежный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.S03.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"79de65b1-477c-51c3-9af9-69bc2fa82e6f":{"article":"LNEDS10M.101.T01","material_id":"4eddadf3-4f83-5479-b60e-94d697d0d936","name":"M.101.T01 Белый снежный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.T01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"56a948bc-88f6-5762-aaf0-6b495a23c4be":{"article":"LNEDS10M.101.W01","material_id":"7278e0ef-6c90-5a17-91f5-c4fc11067495","name":"M.101.W01 Белый снежный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.W01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"9feb7766-2af3-5b3e-8f83-f6cde89ef534":{"article":"LNEDS10M.200.S01","material_id":"5ea9577b-621f-5e96-b211-b78c8a7b1358","name":"M.200.S01 Голубой пыльный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Голубой пыльный M.200.S01.jpg","sha256":"69a715fac0d9d0bda52ac212cfe5a8af5595e87efc815a92c94572d8e235fe57","expected_size_bytes":163437},"30bfb279-4832-50ad-b09d-68cf86b1ddeb":{"article":"LNEDS10M.201.S01","material_id":"2f07ceb7-0826-5ca7-927f-90bab488abd5","name":"M.201.S01 Синий скалистый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий скалистый M.201.S01.jpg","sha256":"75f101722a336cf876205e76b21dc5ebf3947a54c87ea3a27b759332d0f06378","expected_size_bytes":163437},"4192e3a1-8382-51dd-9f8d-b81df03788fe":{"article":"LNEDS10M.202.S01","material_id":"3b230ba2-0858-55f0-aaaa-85b9a99d84a3","name":"M.202.S01 Фиолетовый небесный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Фиолетовый небесный M.202.S01.jpg","sha256":"1244c7fe37334462d69670951a7714f99f9f5acf1c90594afc8c5a64a5bf2f0f","expected_size_bytes":269126},"1509ca37-7ae9-51d2-80af-1239acf6580a":{"article":"LNEDS10M.203.S01","material_id":"5c52068a-d159-54c6-b743-88f387b51dac","name":"M.203.S01 Синий дымчатый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий дымчатый M.203.S01.jpg","sha256":"b04e22353572d30744abc3564cd5d8267fc7fbbb4427941637cc8a6182a28d21","expected_size_bytes":591620},"7ec7eb01-b484-5253-9874-58d47cb0b28c":{"article":"LNEDS10M.204.S01","material_id":"89e8ca36-f9b6-5cbc-91f8-3e3f728f7296","name":"M.204.S01 Синий пыльный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий пыльный M.204.S01.jpg","sha256":"91678cd88c19ba8056713fb8895650ef398c29e0e93a2a85c3082133954a9f8e","expected_size_bytes":24662},"8ab20555-8beb-51f6-affb-d66dd750ab04":{"article":"LNEDS10M.205.S01","material_id":"302d29a9-3b7e-5991-8376-87fb14fb4640","name":"M.205.S01 Синий кобальтовый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий кобальтовый M.205.S01.jpg","sha256":"3a975bffc17a67b877e057f6e0e511d291009901aaf56807ebe593bba63eb5da","expected_size_bytes":7632},"cbd424b7-668f-544b-9f16-5720a2b24fda":{"article":"LNEDS10M.206.S01","material_id":"73ae2c08-c3c5-556c-96fc-bbd9dd54e022","name":"M.206.S01 Синий смоговый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий смоговый M.206.S01.jpg","sha256":"b63809d789fa0247fd1ee6c2b89a3ba40fcf2ab335a1c04cec786eeadd895f11","expected_size_bytes":33310},"7f14959f-1c48-57f3-9b85-acf10b0e2b7b":{"article":"LNEDS10M.326.S01","material_id":"a58f59d0-9583-52a3-9c92-47a100451460","name":"M.326.S01 Бежевый кашемировый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый кашемировый M.326.S01.jpg","sha256":"e837af9fc6a670035dd1aacb0f129dcdfb303cb0fd6bb158b0d987ba13b611a1","expected_size_bytes":163437},"e9601d56-231e-544c-b580-bdce3dc443e6":{"article":"LNEDS10M.326.T01","material_id":"7a7120a9-e592-55e6-922f-4b918d603274","name":"M.326.T01 Бежевый кашемировый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.326.T01.jpg","sha256":"e837af9fc6a670035dd1aacb0f129dcdfb303cb0fd6bb158b0d987ba13b611a1","expected_size_bytes":163437},"2a9bea5c-3492-5eed-87d0-d491ce7e72f8":{"article":"LNEDS10M.327.S01","material_id":"745bb67d-3819-55eb-bfbf-ff4f398d43e3","name":"M.327.S01 Бежевый грозовой","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый грозовой M.327.S01.jpg","sha256":"bde5947dd50f90e215257e2c86be4a03635c9bf2d7631cf9819dcbb7be253d9f","expected_size_bytes":163438},"488d922e-d0f6-510f-aaad-68a7fc73e65f":{"article":"LNEDS10M.328.S01","material_id":"8310d84b-cd31-569c-81fb-6fc3c4c2351f","name":"M.328.S01 Бежевый льняной","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый льняной M.328.S01.jpg","sha256":"dad96c6f13e73173d226d76e11a6f9cc849923fe0908eb75bb1c3fac49e99885","expected_size_bytes":163437},"6892b499-808b-5d28-85a6-2e5c6d37d935":{"article":"LNEDS10M.329.S01","material_id":"f6661033-46f4-5f5e-8a19-ef48eef20326","name":"M.329.S01 Бежевый зерно какао","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый зерно какао M.329.S01.jpg","sha256":"f6a4a5d3ac1d1016063ac3c4a4aca61b46f9e3936dfbefcd5f4212631e0233e9","expected_size_bytes":163437},"a7e1059e-5ba7-5340-ad23-19264837ec8d":{"article":"LNEDS10M.330.S01","material_id":"3794de71-5094-5c0c-9de7-2fb35226a21b","name":"M.330.S01 Бежевый дымчатый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый дымчатый M.330.S01.jpg","sha256":"4bb02df8ac24f8a9cfeaab69b4aa808e3d4eff23750ceb45d49c7e033ff85ce8","expected_size_bytes":163437},"05d2e123-ddd9-52be-9d4b-6cb061da3134":{"article":"LNEDS10M.334.S03","material_id":"65b6dc9e-f915-5410-be67-e6d41c03728d","name":"M.334.S03 Бежевый песчаный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый песчаный M.334.S03.jpg","sha256":"4672d21c197bd7e48b4dc9beb34ed1582f9d97c7a96c34939ff39f991898ae1f","expected_size_bytes":9533},"97384a6d-aea6-5775-80c0-7d30abd9e2e3":{"article":"LNEDS10M.335.S01","material_id":"d075930a-4cc6-5324-b966-2642fae3ef69","name":"M.335.S01 Желтый лимонный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Желтый лимонный M.335.S01.jpg","sha256":"37ec9cb7d9f6cc61d4859ef2382a5ac062c7ab16f28197283bfe4fa9134c664a","expected_size_bytes":33417},"5e15cfa1-bd97-5836-89a3-f5cbe84ef246":{"article":"LNEDS10M.338.S01","material_id":"b252d731-22db-532a-aa91-fb59dad94672","name":"M.338.S01 Бежевый кремовый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый кремовый M.338.S01.jpg","sha256":"20ff1d21d1d747891a9bf0e7a1a0bca4ff2d44ffbe6690524a0ae12ed4823816","expected_size_bytes":592696},"2f163848-fe42-57f4-83d4-464925b7796e":{"article":"LNEDS10M.344.S01","material_id":"b04232f3-9604-5a8b-bfa8-bdc88176b463","name":"M.344.S01 Желтый лаймовый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Желтый лаймовый M.344.S01.jpg","sha256":"136b35c3d772182470dccf8f7fbbf8b0d5eca99f27f74439f9b5c05ca8155675","expected_size_bytes":592966},"b6ba333c-e5b0-5d42-aa39-7a59d7294c43":{"article":"LNEDS10M.418.S01","material_id":"6a34caeb-e14a-5ad5-98f4-de66465dec3b","name":"M.418.S01 Серый туманный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый туманный M.418.S01.jpg","sha256":"144e4cf288fddda1e122c482b497a92ab93f33c456f789d41a0f1a3c5a258cc1","expected_size_bytes":163436},"67464155-52a3-532d-9dc8-ea607f136af0":{"article":"LNEDS10M.419.S01","material_id":"5ad719df-56f6-5c1e-ab76-e81b42bc97aa","name":"M.419.S01 Серый галечный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый галечный M.419.S01.jpg","sha256":"c7213c47a9c540ee6182f9d04a738316626980156ef72ec1654cc523d8134791","expected_size_bytes":163436},"dcd31e06-7f37-5147-bb7e-d5030e9a7f6b":{"article":"LNEDS10M.420.S01","material_id":"b595c14b-072a-5953-b29d-617d2237d812","name":"M.420.S01 Серый гранитный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый гранитный M.420.S01.jpg","sha256":"87e05aac5259f003795129e3109086908d4520c5511a61fae549302c5f4d3a11","expected_size_bytes":163436},"1770a6cf-ad1b-5ab6-b498-5d13e910ac98":{"article":"LNEDS10M.421.S01","material_id":"e9f14e02-1001-540c-af69-7a615698d51f","name":"M.421.S01 Серый доломитовый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый доломитовый M.421.S01.jpg","sha256":"266a88014153a8337d76bd91f7b34f1f4f1ef06bbaf5229d585a77c00eff8f0c","expected_size_bytes":163436},"5b2c4a33-d637-5918-8733-13406749221f":{"article":"LNEDS10M.422.S01","material_id":"19b771b5-bbc5-5bb9-94b8-0dc8e98b7371","name":"M.422.S01 Серый сажевый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый сажевый M.422.S01.jpg","sha256":"dfa0fa1da8ea18a06c63e6baecfbd767d5cfab672acaf2bf07536d85ed0f488f","expected_size_bytes":163437},"a23674df-c62c-5cae-b2e5-5dd1a9bf5018":{"article":"LNEDS10M.423.S01","material_id":"7c2cd56a-efea-50a9-b6fc-77d791d7a43c","name":"M.423.S01 Серый графитовый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый графитовый M.423.S01.jpg","sha256":"158232930e0a80819217c04b2590cd2b77d6979db3fec8dbd4823c87e101cde9","expected_size_bytes":163437},"338bcffd-8fd4-5b59-93fa-556a15458bcb":{"article":"LNEDS10M.423.T01","material_id":"2a4f7c6a-4285-585d-862e-7ce176c8dd44","name":"M.423.T01 Серый графитовый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый графитовый M.423.T01.jpg","sha256":"158232930e0a80819217c04b2590cd2b77d6979db3fec8dbd4823c87e101cde9","expected_size_bytes":163437},"33aa1173-250c-5f41-84a5-f3b1982abd3a":{"article":"LNEDS10M.424.S01","material_id":"a3728532-59f7-5f16-a77c-1783f0971c89","name":"M.424.S01 Серый пепельный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый пепельный M.424.S01.jpg","sha256":"6941153e7ebbdf894cbaf7dbfdc8799aa6f6c9156cd9913cf4b27eef0ebcd264","expected_size_bytes":163437},"25a5acf0-2ccd-5b28-820b-28a8258285fc":{"article":"LNEDS10M.425.S01","material_id":"e7f509bf-9d40-5a18-a4c2-75557895c985","name":"M.425.S01 Серый пасмурный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый пасмурный M.425.S01.jpg","sha256":"93edc3c1209806d1a9546a5e4fceb7bc0b8755c746dcf5cee316baf75bce9660","expected_size_bytes":163436},"b35082b3-b084-56ba-b563-3dab30eead11":{"article":"LNEDS10M.426.S01","material_id":"77d6d79c-f765-5a47-8e69-38b00039abbf","name":"M.426.S01 Серый сумеречный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый сумеречный M.426.S01.jpg","sha256":"fbbf49ccc45a832b1f00aceafabf2fa485135fe135c4deeb3b7b3f5327d89991","expected_size_bytes":163436},"19b0d09b-e002-5f62-84c6-c1255561b924":{"article":"LNEDS10M.427.S01","material_id":"59ce963f-fc25-58d6-8029-c14a9f35b63c","name":"M.427.S01 Серый вулканический","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый вулканический песок M.427.S01.jpg","sha256":"710d9cbb4be881633aa65d2a573f0cbd636863fc3350ea0db91f0c8e08bd1375","expected_size_bytes":163436},"a89bb531-e9a0-5bc1-a005-db59c8757c21":{"article":"LNEDS10M.428.S01","material_id":"4ae04c97-aab9-5080-9cbc-a9ad730e84bb","name":"M.428.S01 Серый древесный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый древесный M.428.S01.jpg","sha256":"0450529df1f922e27dec6406cf9d5eff58cea1f30ab83638887d882f20f740bb","expected_size_bytes":163436},"5d036962-5fff-51f1-b231-3013abb4784d":{"article":"LNEDS10M.429.S01","material_id":"74e964b5-5ed6-55a9-845e-31463dd6991d","name":"M.429.S01 Серый кварцевый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый кварцевый M.429.S01.jpg","sha256":"99ecf973b2e32984efb026887516cfaa7ac0b1d64ddf9ed6921180331faf9661","expected_size_bytes":163437},"b543d931-b97e-5fc3-9420-59cff80a86f7":{"article":"LNEDS10M.430.S01","material_id":"22ad0811-34bc-5c06-a9b3-9beca2fe09b6","name":"M.430.S01 Бежевый галечный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый галечный M.430.S01.jpg","sha256":"52fe1a01325305792f78e7b70aad205f8631b83a3c727532c74041c80074f2c8","expected_size_bytes":163437},"707866c2-d90b-5212-b2af-da4545dbd002":{"article":"LNEDS10M.431.S01","material_id":"f79dd88e-11c7-5831-a737-16d81e19125d","name":"M.431.S01 Бежевый древесный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый древесный M.431.S01.jpg","sha256":"ebf364ddd198853b6920e1eb9fbcfdc3b8c36d0a9d5d78c0940388925ec9cc9f","expected_size_bytes":163437},"e1d9bfb2-b897-5ce1-bb45-518c34f16b95":{"article":"LNEDS10M.435.S01","material_id":"e1d5da50-f8e0-5b6a-b83f-726c3c1506c6","name":"М.435.S01 Серый бетонный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый бетонный М.435.S01.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"f90b7ef8-92b1-5ad8-8bc5-1524cb1a4ffc":{"article":"LNEDS10M.435.S03","material_id":"b4027cb2-d3c7-5fa9-ad2c-1a80206dccb2","name":"М.435.S03 Серый бетонный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\М.435.S03.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"c0e4f57e-03d7-5277-af04-db85906f7acb":{"article":"LNEDS10M.435.W01","material_id":"06b78483-9fef-579f-a5d5-d6b9945e647c","name":"М.435.W01 Серый бетонный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый бетонный М.435.W01.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"ea7db65a-b8db-54ac-a4c9-dd3c838ae6d3":{"article":"LNEDS10M.518.S01","material_id":"57c9d433-01de-5b1a-99fa-7b2432984785","name":"M.518.S01 Коричневый мускатный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Коричневый мускатный M.518.S01.jpg","sha256":"d3c2e8b1b730d53a2f90371cca3df93ddd8a806bcbd42b2c240dca345b4d4b77","expected_size_bytes":163437},"f68deaad-1053-5b6f-8aca-254475038fa7":{"article":"LNEDS10M.600.S01","material_id":"0e6420c5-d18e-50ee-a663-bfac7bfbfbad","name":"M.600.S01 Серый  мостовой","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый мостовой M.600.S01.jpg","sha256":"78f3e538bac05b9e62766c7379d1d50a795c9eca1d14389823b5c3ce19f9a6d1","expected_size_bytes":163436},"390ab50a-abfd-5859-94ca-f1d21cb8a1cd":{"article":"LNEDS10M.601.S01","material_id":"9269724d-3721-5535-9b77-ad6be0f690a2","name":"M.601.S01 Зеленый чайный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый чайный M.601.S01.jpg","sha256":"054d709663b3ecbdb1f38a1a91801c4f15387db8150f3f424008a173989c4f41","expected_size_bytes":163438},"086b0944-d381-56c3-8295-ef22eb7b64ce":{"article":"LNEDS10M.602.S01","material_id":"c12f5b93-a2dd-5774-963e-13be9716bde6","name":"M.602.S01 Зеленый буковый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый буковый M.602.S01.jpg","sha256":"fcb5c816a24f34e5535f6f51953f5f46b7f16ce89a6f963c66f4f04f34be3d62","expected_size_bytes":163437},"459f0afa-3491-51cb-a06c-cf5c12121e69":{"article":"LNEDS10M.603.S01","material_id":"07997594-1504-5236-8c1d-704862d34580","name":"M.603.S01 Зеленый тростниковый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый тростниковый M.603.S01.jpg","sha256":"31383464de63c44fbc6a02e2d3f03f9c7f9149460d6410d307f2d68b7c00a159","expected_size_bytes":163437},"8e3b82bf-cf7f-5c65-aa45-a847e2da97b1":{"article":"LNEDS10M.604.S01","material_id":"dae42858-5eb9-5ef1-a036-52017ec2209d","name":"M.604.S01 Зеленый еловый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый еловый M.604.S01.jpg","sha256":"27d6a69b432950b7424a9d79d0d00bef2474abde946ba82afc263b27342e5b75","expected_size_bytes":163437},"a03aedb3-6b8c-5da5-8e30-a5a789196ec3":{"article":"LNEDS10M.605.S01","material_id":"eca9cdda-7451-561c-92ba-1ffcd1c9cd31","name":"M.605.S01 Зеленый мятный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый мятный M.605.S01.jpg","sha256":"d554f884acdc8b5110bb7462894070ef21d98b52ccfbadb702072ce7e0df576e","expected_size_bytes":9531},"929010eb-a09e-5147-bb2f-078051e893c1":{"article":"LNEDS10M.606.S01","material_id":"2f013369-3757-58bd-976f-c940f1ed101d","name":"M.606.S01 Зеленый ментоловый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый ментоловый M.606.S01.jpg","sha256":"953e7be9a84b283fd2d28e56082ecb90014a5e1f0e30e851ec55019411db2fe8","expected_size_bytes":16054},"221089dc-fbdd-535f-8329-a4cda32f5c2e":{"article":"LNEDS10M.607.S01","material_id":"586a531e-9189-5c01-aa87-4a0e7c1073e9","name":"M.607.S01 Зеленый ивовый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый ивовый M.607.S01.jpg","sha256":"dca2ad079f88f83d53109b09359e466b34814b9d2c0587d8f87d852c9da029f4","expected_size_bytes":9533},"417a36f8-fbab-597b-b437-055291422b4c":{"article":"LNEDS10M.608.S01","material_id":"47ba3505-859b-507d-a96d-597eb031507e","name":"M.608.S01 Голубой морской","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Голубой морской M.608.S01.jpg","sha256":"a56b1d80e9e482f40b7265f7ca48424d6337dad213dfdef631784d51796a6bc6","expected_size_bytes":634},"432b980e-7719-5ed8-8832-fe06b2d9b2a6":{"article":"LNEDS10M.700.S01","material_id":"79e80bc6-07b7-54c9-9ac5-cc60b3904062","name":"M.700.S01 Розовый телесный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый телесный M.700.S01.jpg","sha256":"0880b22791c1c4573890fe10f3469e186f1756cd74f6684e5e0217aa2f0cc588","expected_size_bytes":592739},"695c9c3e-dac6-5cec-8c6e-ae45d08f55fc":{"article":"LNEDS10M.701.S01","material_id":"78df7d4c-1044-516b-aab1-b6dd73e1e5dd","name":"M.701.S01 Розовый светозарный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый светозарный M.701.S01.jpg","sha256":"d32284084bbc89753c0aa7ddca60bad038dced2b8c7ed7eb08c5082040598871","expected_size_bytes":7632},"0a4cec44-9ef0-531c-b9d4-24c9074212f6":{"article":"LNEDS10M.702.S01","material_id":"0278390e-2618-5d45-a0e5-4c7abcb2c925","name":"M.702.S01 Оранжевый цитрусовый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый цитрусовый M.702.S01.jpg","sha256":"40f64b83315ad4499a2c8b426bc9cea0cc132b662fb914ac5d9fc7c2645db77f","expected_size_bytes":593155},"b0cbd728-aa24-55da-a0ec-0580f59fe104":{"article":"LNEDS10M.703.S01","material_id":"74848834-e3e2-583a-ac3e-bc3c84285da3","name":"M.703.S01 Оранжевый коралловый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый коралловый M.703.S01.jpg","sha256":"dce7811b3db14bae3af5a6944c63fb79973a796d155e4d9e18bc5186ea112c2d","expected_size_bytes":593004},"7f1bda53-962c-5eb9-a8b7-9ed85169fe33":{"article":"LNEDS10M.704.S01","material_id":"79373a85-e80a-5115-ab0a-e00bc01fec7a","name":"M.704.S01 Оранжевый огненный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый огненный M.704.S01.jpg","sha256":"7b2fdf7b17c0457412ff46036e6c16d8570c6f76b33a26ddb46494f0764db512","expected_size_bytes":593128},"204ad5dd-c877-5019-b573-b7aa311baff7":{"article":"LNEDS10M.705.S01","material_id":"d636d2b3-f189-596a-8ef3-c746e92d6bd5","name":"M.705.S01 Розовый маревый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый маревый M.705.S01.jpg","sha256":"b8de1c4c6f0a8348fad38e034324e8567504ddb6a3926d5dc46d4005e7ee9142","expected_size_bytes":269580},"0a305ffb-7b28-5c4e-9705-c22ccb1536a5":{"article":"LNEDS10M.706.S01","material_id":"de19a136-1bf4-5721-9e5a-4d1199c14431","name":"M.706.S01 Фиолетовый зимний","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Фиолетовый зимний M.706.S01.jpg","sha256":"56bfe96fe5fd971fa796c6fa9274e1f4f3417aa4d50e872f9badab3261b2775b","expected_size_bytes":12875},"e2281d5c-c85e-5672-837c-2549357d8550":{"article":"LNEDS10M.707.S01","material_id":"fd2453f6-d84c-550e-8e2d-b57474370d7a","name":"M.707.S01 Терракотовый ореховый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Терракотовый ореховый M.707.S01.jpg","sha256":"f33c9bc8bb843c63d1cf857e676858d1a7ef7e3bf333ad9d4b089fcb2bcd8d2a","expected_size_bytes":282779},"03b32b57-3725-5b3f-82ba-431500399656":{"article":"LNEDS10M.708.S01","material_id":"ab8205c8-0159-5e6b-8993-6f3298d26106","name":"M.708.S01 Каштановый чайный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Каштановый чайный M.708.S01.jpg","sha256":"1915c12adb1afccb50274818eb7e27b0039a4e20dbcc107192267906b08210a0","expected_size_bytes":662},"4b96cad4-6def-5ecc-8d72-61c68d6f6f5c":{"article":"LNEDS10M.709.S01","material_id":"7e99edb8-7bd6-50a4-ac03-5578abc2e373","name":"M.709.S01 Розовый древесный","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый древесный M.709.S01.jpg","sha256":"03bf4c1037335e55f8fe2468250ac1402c0799d0637669b2f6fb22e4657af8f4","expected_size_bytes":594},"041d256d-6871-595b-b265-1f5046244113":{"article":"LNEDS10M.900.S01","material_id":"625a737c-c58c-5f41-af8a-56e330eb0500","name":"M.900.S01 Черный шунгитовый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Черный шунгитовый M.900.S01.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"f31e084e-e6b4-5056-8e3e-b88e4599a490":{"article":"LNEDS10M.900.S03","material_id":"1c60e929-52ab-50bf-ab97-7209a7c874bd","name":"M.900.S03 Черный шунгитовый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.900.S03.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"a23b9be8-35e6-5ef4-8a9a-1618ac5ac9a6":{"article":"LNEDS10M.900.W01","material_id":"0020917f-b5a9-592c-863a-26f92deaa393","name":"M.900.W01 Черный шунгитовый","thickness":10,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Черный шунгитовый M.900.W01.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"2229d4d1-68f2-5bfc-924b-ea3dd15656a9":{"article":"LNEDS16D.300.W01","material_id":"4ad1be67-6f36-5189-ac33-8a3dacf56503","name":"D.300.W01 Орех Ставропольский ванильный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.300.W01.jpg","sha256":"314d1ac51c7e7f54af768209eba18ce933a7692e02fda6b494919daa14b49faf"},"d588e6e0-84f6-5499-bd6f-151e684a0ac6":{"article":"LNEDS16D.301.W04","material_id":"472f3ebe-dca5-5582-810a-e0a07d26235c","name":"D.301.W04 Дуб Уральский ячменный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.301.W04.jpg","sha256":"b4364c9b4e8b6ab4a4dc7f31d43317bbf9cfc784584079942f9b060d504bb9ee"},"65e226c4-6d8f-59e9-8526-8ffbdcbe8c09":{"article":"LNEDS16D.302.W04","material_id":"cf7d8d35-4bfc-5ade-a8e5-4203780d7f6a","name":"D.302.W04 Дуб Уральский какао","thickness":16,"length":2800,"width":2070,"relative_path":"D.302 W04.png","sha256":"5b0b13fecb9953a02a83adc3d6af9e12229f8c6df3bccb2c3a0b364a13aff39b"},"bb824202-c94a-55ab-98fd-f7114e6722ea":{"article":"LNEDS16D.303.W04","material_id":"f5e5844f-1d00-528d-b7ee-0b78d95c33c0","name":"D.303.W04 Дуб Астраханский белёный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.303.W04.jpg","sha256":"ff0acf3559d90d87f4849dab843aabedb6d4fe091c715248a179bafed52558ce"},"784b729d-7d5a-5d1e-8437-fb73cdaa0bb6":{"article":"LNEDS16D.304.W04","material_id":"80cd88f8-5685-5ff9-a6d9-3e0bc86b92e1","name":"D.304.W04 Дуб Астраханский ржаной","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.304.W04.jpg","sha256":"0e818c01c7c99702d14ca2c508ec27751eeb050335840b80f403053e16403c53"},"90fffee3-10c0-536e-ae4e-c9d0e1c99d62":{"article":"LNEDS16D.305.W01","material_id":"6a149cf7-586d-5121-b34e-dfd020c9443b","name":"D.305.W01 Ясень Тверской льняной","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.305.W01.jpg","sha256":"a186ce6878bff9416f42f3122127717557ff38d7cbb36341643d78ca7ded44c1"},"ed8e50e2-e4ed-5665-92d8-1332bdbc3894":{"article":"LNEDS16D.306.W01","material_id":"bb77744f-e099-5e23-8413-affa699dcab6","name":"D.306.W01 Ясень Тверской ржаной","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.306.W01.jpg","sha256":"5f596a043b33982bf13a5555c0ce6b4d54f7926b4192bdb2de6cd0744d8aeef2"},"70192553-6f89-5cc8-929c-beff8adb220c":{"article":"LNEDS16D.307.W01","material_id":"28421964-e87a-5b15-b1a0-904426c5a0d7","name":"D.307.W01 Орех Ставропольский дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.307.W01.jpg","sha256":"fd9374220abb0b3072693ecb7203e038dc5dbd619a656a99d3e09c50480e802b"},"f8ae02bf-0b24-556a-b22d-19b7517cc725":{"article":"LNEDS16D.308.W04","material_id":"d0901fed-71de-58f4-896e-8e9086ef8c88","name":"D.308.W04 Дуб Ладожский ржаной","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.308.W04.jpg","sha256":"4667d275479892b205dd7a64dd872804fd4e28daed731f1185667d4f46f1b120"},"656ee338-88fd-550c-ba5d-561a721c21c2":{"article":"LNEDS16D.309.S01","material_id":"b9163cd9-5a9a-5ca7-b5f9-853db3cd0dc5","name":"D.309.S01 Дуб Елецкий гречишный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.309.S01.jpg","sha256":"2e582bfe607c1ed0255cc89b46435d8441f130dd05239059b6da386140aa5b6f"},"4aa53404-a8a3-51bb-bc3f-7a5bfb150d48":{"article":"LNEDS16D.310.S01","material_id":"faf6b139-3bb2-59db-8b99-a30572d915cd","name":"D.310.S01 Бук Калининградский гречишный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.310.S01.jpg","sha256":"09626aeb8d8e69cf6c332e89005d9d753312e961028541abbb0dcc5080f5fc4f"},"77ce29b2-d463-5d13-8d15-99c152615d12":{"article":"LNEDS16D.311.W01","material_id":"e0605e69-a5b1-547e-912d-679208980ea4","name":"D.311.W01 Вяз Ирбитский дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.311.W01.jpg","sha256":"e984c6cf8407ab390a191932b639a618d404e2042b32b8fce5838c86ea598221"},"47e26506-26bd-5309-a20d-6628c91b3832":{"article":"LNEDS16D.312.W01","material_id":"497e4ebc-469f-5c67-97cc-e216d7683853","name":"D.312.W01 Лиственница Байкальская пшеничная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.312.W01.jpg","sha256":"6119c6744f1d997e9e9ba953ba92291d1a2fb55561ab994220d890a6f4b5f5ea"},"2b788aba-d67e-5377-9ab2-1d6868edb35c":{"article":"LNEDS16D.313.S01","material_id":"148df7aa-3fa1-574c-8366-a51a80412a98","name":"D.313.S01 Каштан Черноморский мокко","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.313.S01.jpg","sha256":"af8e7ca03f51629a8b817db0390f5e0759f115d586663e3d1bd08a242fff0d48"},"df152835-f823-57a1-8bea-4197cb2469d9":{"article":"LNEDS16D.314.W01","material_id":"1fa55f26-ac8c-568b-bb10-10359526b67a","name":"D.314.W01 Каштан Адыгейский пшеничный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.314.W01.jpg","sha256":"c8af38337ccb5e5287b654dcde0b59dfb6ca782e3641ef3fcd69db8e103bf86c"},"28a68b31-72e4-517c-b232-84e85eabd032":{"article":"LNEDS16D.315.S01","material_id":"708567df-56bc-5c4d-9a22-c6f49eca6b93","name":"D.315.S01 Каштан Краснодарский гречишный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.315.S01.jpg","sha256":"a557847b1ccccf6b1c56dd75d5a88dd34aa6a4116d67d0eba76f5a14e7e52101"},"a480fbb0-0e70-5b80-a356-366a33d56820":{"article":"LNEDS16D.316.W01","material_id":"83902709-e992-5a01-b52a-9ed94d341019","name":"D.316.W01 Дуб Владикавказский пшеничный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.316.W01.jpg","sha256":"4a8464b23858c9ba866c9615cd2d6f6f93a071cffdf201f013033c9697789121"},"30d2d0ba-82f9-5597-9189-8b71029e2134":{"article":"LNEDS16D.317.S01","material_id":"c3fdbb44-fce8-5101-b966-193ef586357e","name":"D.317.S01 Дуб Елецкий пшеничный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.317.S01.jpg","sha256":"db62b44ec2c612332939196df88b4014959bc0d59fb4e928fee327c53e87b20e"},"2f19aedc-5b5c-5865-bf65-ed789089175b":{"article":"LNEDS16D.318.S01","material_id":"55312a30-668b-54fd-8cc4-8b986f9ef820","name":"D.318.S01 Дуб Печорский ячменный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.318.S01.jpg","sha256":"c8aa4da429e05070468527b47a2831a534a1718554bdf7a46d5b5a2e8f106efe"},"86ddaf56-f0fd-5ae3-8d2b-aee362067dea":{"article":"LNEDS16D.321.S01","material_id":"84659c89-7fc6-5e29-b615-d8185e5042ec","name":"D.321.S01 Бук Калининградский мокко","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.321.S01.jpg","sha256":"e784ae0f15d3c58e2b9d758ae0501b36311a883448a8497e76753ffba6a2a5d7"},"c2039027-8f2e-56d0-8d66-c25be689c041":{"article":"LNEDS16D.332.W01","material_id":"18f12121-1b7e-5481-b0b6-ba7c03792a51","name":"D.332.W01 Сосна Выборгская глиняная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.332.W01.jpg","sha256":"e84a5a6374b401fd6bd041327d13f108bea4e79e7168f76b12c631e3244ece56"},"a2d8de30-2d78-5171-9891-36dfadd352e3":{"article":"LNEDS16D.333.S01","material_id":"08383e44-8a99-58e6-a5c1-106d869fec9f","name":"D.333.S01 Яблоня Кубанская снежная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.333.S01.jpg","sha256":"fc9d478b251ece1b4ecb4f40e94d833d35474846f9c9bb838e361fc22d307c5b"},"0ec7bec3-cbe4-5f13-95c0-08358c4bd02a":{"article":"LNEDS16D.339.F02","material_id":"2a24d3e7-60e0-584d-a5e7-53db7395a680","name":"D.339.F02 Сосна Мурманская снежная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.339.F02.jpg","sha256":"b525524ddb435cdd22291662494b173d6dff352db78d19c49ba837cb2d7da951"},"3754fa92-e6e5-55ac-a5af-062198e5abf7":{"article":"LNEDS16D.340.S01","material_id":"f1479c2e-5f82-57e3-8e13-7ba62b5583f0","name":"D.340.S01 Магнолия Курильская ванильная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.340.S01.jpg","sha256":"7ca240d76cf1bf0c5209fd01a6341f76f0f89cb4452b9299a3e586a6a3a5deb2"},"bef1235d-4ef4-5499-aa3b-f6804a440e87":{"article":"LNEDS16D.341.W01","material_id":"bf161c97-6ada-5cac-a181-1214fad4251e","name":"D.341.W01 Дуб Коломенский молочный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.341.W01.jpg","sha256":"128d1059f337ab081f315de8528d5600ac6094d0b80ec0ae09cf14034ea0c7b4"},"58dddbc8-d84d-5e35-b38b-3abfd26ff24b":{"article":"LNEDS16D.343.W04","material_id":"95acf3bd-4c36-5c3a-8bf4-bdc28f6edacb","name":"D.343.W04 Дуб Суздальский молочный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.343.W04.jpg","sha256":"2337da575abb18896fe496d959d8df135f2707e26c3eb040e7003f1371f7112c"},"a2ee0112-c347-5e7e-b4ea-9188b34d34c2":{"article":"LNEDS16D.348.W04","material_id":"20d8356c-50e2-58cc-b78e-8f02f48c4a3e","name":"D.348.W04 Дуб Никольский белёный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.348.W04.jpg","sha256":"2c66e51aa1c3259fd809d7f6b83fecfe3e2a399ab1bebb6b0be70b66d6f6ac69"},"6f10972d-e142-5fc9-9c71-464db52f9c0b":{"article":"LNEDS16D.349.W01","material_id":"f2fa8223-f5ab-5777-bb98-3f254892b75f","name":"D.349.W01 Тик Белогорский дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.349.W01.jpg","sha256":"a7e8b78039a650ac0c7c6bec5c120bb0a27ae1a346607dbd00d91641239ba1c6"},"dcd7fd24-f076-507e-b7c2-ca0af347a88c":{"article":"LNEDS16D.401.F02","material_id":"a3ffdcfb-e16c-5341-bde3-81591730e4f9","name":"D.401.F02 Орех Ростовский платиновый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.401.F02.jpg","sha256":"4baf2857d30ba4a432be8e9f529160ae0003c550159534d9dab301be75e60b05"},"ff18d801-2649-57f0-b5c4-4870965b9a87":{"article":"LNEDS16D.402.W01","material_id":"285f70bb-40d1-59f7-84da-e204ddf5d9ef","name":"D.402.W01 Кедр Енисейский дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.402.W01.jpg","sha256":"f6c7475adbf10dd21ab45df8adb20360bf2a8f6e97f4e635a331d49c0933bd23"},"c10ec6c5-7328-58f6-bf59-c2b8b1161902":{"article":"LNEDS16D.403.S01","material_id":"d905717a-5c79-56e5-a86f-663f2b9f0b9a","name":"D.403.S01 Дуб Елецкий дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.403.S01.jpg","sha256":"ea00bdfc02095f2f3f79e58d0d548af024bc737141ad24ce688d75b514fb28a8"},"feaca7c6-cc85-5bd3-8a40-f87d30314e23":{"article":"LNEDS16D.408.W04","material_id":"c6bffd17-b560-5566-8278-83b0eb986d3b","name":"D.408.W04 Дуб Муромский какао","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.408.W04.jpg","sha256":"95fcfbd2e19f52e97f1450f3ccb4a5332a9a02397f47abb42bb43969e7f8a2fd"},"3e2cc39a-df6c-5029-9211-89983b6ae972":{"article":"LNEDS16D.409.W04","material_id":"64ad80a9-4e61-5c54-a68e-219824c8935f","name":"D.409.W04 Дуб Подмосковный снежный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.409.W04.jpg","sha256":"073d9facc1dc876909e60faa42c11b7ea7ae85812df783a0db4e579687c4baf5"},"800296af-c6fc-51e7-b41d-4aa1aa1a668e":{"article":"LNEDS16D.433.W01","material_id":"22eb48af-86d8-5435-902b-76c9ed256d24","name":"D.433.W01 Сосна Выборгская ванильная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.433.W01.jpg","sha256":"ee3e7b1e818e8686504e457fef4dc82b1c02198be6a8dfd5dd13a97442939fc2"},"e5b5740f-7e21-53c8-8e46-a888a6030cd8":{"article":"LNEDS16D.500.S01","material_id":"3bb6b026-3c67-5614-945b-4cf7e6caa2b5","name":"D.500.S01 Орех Ростовский гречишный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.500.S01.jpg","sha256":"7ae3d9610ebf9cf3a14e088e967c05957b9a6026a3b1ff3a936533d25703b18e"},"f27b287c-b61b-55ed-ba9f-691da21b4445":{"article":"LNEDS16D.501.F02","material_id":"32f7aa07-4e49-5180-aa76-b69f2ed1067f","name":"D.501.F02 Дуб Волгоградский лакричный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.501.F02.jpg","sha256":"22c0badddbd40946ec16f3d82707f2ca60274eb8e39fd17fa69abe6daa12add9"},"839b32c8-eef8-5d35-8ea6-ab72bc273f61":{"article":"LNEDS16D.502.W01","material_id":"dcdbe31e-f3c6-5bf3-b154-c0fb0b5fa808","name":"D.502.W01 Ясень Тверской лакричный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.502.W01.jpg","sha256":"769e549284b8436694f0ac0fca3683163e559c50d3b062d92829c55930301156"},"92875fbd-102d-5b9a-95fe-ed6bfc9d350d":{"article":"LNEDS16D.503.F02","material_id":"cfb70f06-d246-5f14-b414-056e5a501a96","name":"D.503.F02 Ель Дагестанская шоколадная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.503.F02.jpg","sha256":"6c07e6e6070ee3a440091c3c021039c381b38831032cb1b94842374b47d6db84"},"a763cd77-b64f-595a-9a67-5149cafafa44":{"article":"LNEDS16D.504.S01","material_id":"776da742-bfda-5a77-8c7c-3280ab34689b","name":"D.504.S01 Каштан Черноморский шоколадный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.504.S01.jpg","sha256":"59f293d667cb96b1161caf03efa39bdd2d78c68944b9b75c2a6c31cd07981746"},"96877ab3-f3c8-57ed-90b5-e8a3a559ea29":{"article":"LNEDS16D.505.W01","material_id":"0bc19de3-6c89-5fd4-bf4e-ac7e202013f5","name":"D.505.W01 Каштан Поволжский шоколадный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.505.W01.jpg","sha256":"daea603612b6dcc3eab4be12396a97fb50ae2f88a274018e60c24e1fda9e4a3a"},"5b569ff1-a2bc-57ce-a938-4abb97aba1ad":{"article":"LNEDS16D.506.W04","material_id":"4d1ac6a8-4c3a-5d81-b5b2-19ea2f6ab1e0","name":"D.506.W04 Дуб Старооскольский гречишный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.506.W04.jpg","sha256":"29ca04f53a5ecb55c6300b4a09797afdc7a6d3189a3840e0e8388ab2d475ad9b"},"6dc72725-e022-5455-8aac-66b1d51d50e7":{"article":"LNEDS16D.507.S01","material_id":"ee1236b6-772b-5f6a-a11a-29ea8aa3bb63","name":"D.507.S01 Орех Светлоградский какао","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.507.S01.jpg","sha256":"761e99ebade02a33b48cd4d523b888c64eac9538c9d7d79feb066129ce0d974e"},"3937f72d-f9ed-5317-9948-9c14023b8f2a":{"article":"LNEDS16D.512.W04","material_id":"0470dab6-4ba5-5291-9985-5176ab983c0b","name":"D.512.W04 Дуб Казанский глиняный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.512.W04.jpg","sha256":"1ca0867a54b60bf30bd8f6e0f52d1fd5f907ebe5c283419829c27b3eb535ff23"},"541dd7be-d492-5faf-8526-da3fb90a2441":{"article":"LNEDS16D.513.S01","material_id":"6c65f1ed-5e19-5101-9849-40a23e3dd9c2","name":"D.513.S01 Дуб Печорский кофейный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.513.S01.jpg","sha256":"9c5db62216e12a87fb5f40af9f1ec7fde35f6762ddc1f7ed8a96754361dfa2a2"},"0d95e501-e13a-5c12-87b5-bc551a0b80a1":{"article":"LNEDS16D.514.W04","material_id":"1b0bca76-d49d-599c-bc79-cedf0a573ac8","name":"D.514.W04 Дуб Владимирский ржаной","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.514.W04.jpg","sha256":"9b07d6fc520008b09c993f1ac4d1101da81f02ed68b616a9092f19f71de3bbda"},"678fcf2b-fbf8-5611-addb-8fc01ce250c1":{"article":"LNEDS16D.516.W04","material_id":"32a1a63a-5158-57d3-9bbf-8bfc3778a76e","name":"D.516.W04 Дуб Савинский шоколадный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.516.W04.jpg","sha256":"a47fcdd88a2398555abc3031a295b418777b5419dc89e59dd956a7b932b71dc0"},"4cb617cd-a2fc-5b3b-bd75-1042def67b4b":{"article":"LNEDS16D.517.W04","material_id":"9d447d67-344d-59ae-8111-fbb5992dc1d5","name":"D.517.W04 Дуб Муромский глиняный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.517.W04.jpg","sha256":"6813fb0ad8ec3a1f0ea0238adb19334fefa9cae8b4d75e53eee3fe9d380c2edd"},"0777e665-53a5-5dc0-9156-e3e070b7fe3d":{"article":"LNEDS16D.519.S01","material_id":"e82a8f18-4e0d-57e6-8bca-9351d2901a79","name":"D.519.S01 Орех Ростовский глиняный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.519.S01.jpg","sha256":"824b3103b5f73e57016802d4f4889e373ba707601deacf01859d94cd71c8b2c0"},"24ec1ecb-b177-5fde-ac9d-aeb3e27e7107":{"article":"LNEDS16D.520.W04","material_id":"8f1e3189-b02e-5055-986a-9e3a2321b5c0","name":"D.520.W04 Дуб Уральский гречишный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.520.W04.jpg","sha256":"e9745e62ae18bd7147751bb1c9e3f51f25f4dba222de277de6b51f77fa4c6fb5"},"def792c8-5de9-5dd5-af83-16e86e5858d5":{"article":"LNEDS16D.522.W04","material_id":"4a121e99-23b5-56a0-ac33-404fafa1241f","name":"D.522.W04 Дуб Орский никелевый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.522.W04.jpg","sha256":"bab282d5dd096e08bc5d99c6eb83ee3a63b70c86f7b4933480669afc8ea0667a"},"ab53ca86-82ad-5eae-9b5b-b5dceb0fadca":{"article":"LNEDS16D.523.W01","material_id":"73b32dbe-e7bb-53af-ba41-7ed56ef8ba57","name":"D.523.W01 Каштан Поволжский глиняный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.523.W01.jpg","sha256":"bc34861289f097d8b61e7a1fe3c1ffe73a2e44c0fba96f05cba6578a25a5cbfa"},"7ca92a4b-5d3b-5f83-9403-65cd8bb886cc":{"article":"LNEDS16D.524.S01","material_id":"507decd6-ff70-55f4-bcd0-212fa86d8238","name":"D.524.S01 Орех Ставропольский какао","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.524.S01.jpg","sha256":"2023e9d6dcef310eedb78eb60c3b7648806464624d256b07732a67404eb1b9ec"},"d6c705c4-1007-51d2-b1d6-b1cc05dcacf9":{"article":"LNEDS16F.323.T01","material_id":"6d2d8f60-01e2-57a5-ab38-e244e587e7ae","name":"F.323.T01 Мережка Московская льняная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.323.T01.jpg","sha256":"e732de9169ef2c519bfc834fd6d45beee82e93eba2122aa1ae5817d3c78231f3"},"f4b3195f-4e09-5ba8-9501-eecb20989349":{"article":"LNEDS16F.324.T01","material_id":"959e15df-d443-5882-9022-1fc796a599a4","name":"F.324.T01 Лён Тверской молочный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.324.T01.jpg","sha256":"467b09397f1a975cdb92ed2cac88e2df8bc8bcea734d65688c4cae4a9ec5b6e2"},"390f4e18-d1bb-5225-b68d-9ab84f024863":{"article":"LNEDS16F.336.M01","material_id":"c2f3ef5a-6d0b-51b3-a006-cba350688df3","name":"F.336.M01 Латунь Барнаульская сатинированная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.336.M01.jpg","sha256":"a294ca151fb6b62bb218e8b452dd38bede2d112b8f26cab2679d8ba37f045e81"},"fb5114bd-7522-5988-b66b-bcc9c74f9f74":{"article":"LNEDS16F.337.S02","material_id":"b31efb49-632e-5cc5-a471-99081dd9a8aa","name":"F.337.S02 Монисто Марийское бронзовое","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.337.S02.jpg","sha256":"5893657ceb1df562d02baabb04398f145574cef7c9b75e09dd8b5e8cdf258bcd","expected_size_bytes":5754411},"892b8154-bbce-555a-85f3-7f5f8a83c2dd":{"article":"LNEDS16F.345.F02","material_id":"8f109fb1-dbeb-5d76-83b5-91c9b7db7c3a","name":"F.345.F02 Кварц Петрозаводский дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Кварц Петрозаводский дымчатый F.345.F02.jpg","sha256":"c78be591af15cf41b78cc72d1f4d8a5751ed3f2e90743f135f69714b1a1c35bd"},"a0a7caaf-3a45-5f04-b1e1-b1652cc13bf7":{"article":"LNEDS16F.346.M01","material_id":"d85ba84d-acc6-5611-8e39-ec7d6ba2b84b","name":"F.346.M01 Золото Амурское белое","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.346.M01.jpg","sha256":"3870f07350540dc921f9c435840a2e0364828e7a68da3e7fc41691ec71996e24"},"d146bd9d-eab8-5963-bd48-8e89ffd52850":{"article":"LNEDS16F.347.M01","material_id":"86af83a9-af23-5ddb-a38e-4e4ab1eb533e","name":"F.347.M01 Золото Амурское розовое","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.347.M01.jpg","sha256":"d35f4bb9ddc5ea1edcbd577af54976eccbd72df87f33e5e7604e6ac3bd28cdcb"},"b0646928-c58d-5040-a343-cf8b9ee766b5":{"article":"LNEDS16F.400.M01","material_id":"5a01ecb8-1d32-53eb-8c27-40eb68259e65","name":"F.400.M01 Серебро Чукотское черное","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.400.M01.jpg","sha256":"54d81582c8c29f75a02442b2316dd824bc03aaa9755a39ed240250e9cb25fdc8"},"48bfbd71-973e-5252-840f-3c6ede7cc6f2":{"article":"LNEDS16F.404.T01","material_id":"39e1d7eb-6ddc-5872-b8ca-65532585e46e","name":"F.404.T01 Лён Тверской серый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.404.T01.jpg","sha256":"39325042e4482d249aa2329326184aaf6c079db52c127b55856e9192f9d7af51"},"d95f9179-f559-5109-90b6-83ef1bfa79db":{"article":"LNEDS16F.405.M01","material_id":"239b77ed-39dd-526f-8d53-e3610e98e405","name":"F.405.M01 Серебро Чукотское дымчатое","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.405.M01.jpg","sha256":"28b8a57db0bc6fb520cde0fd113f29aaeb77fd4601dcea76eaaf41dc428a7950"},"6a0b72fe-ea6d-549e-84e2-eec939a38fe0":{"article":"LNEDS16F.406.F02","material_id":"49c3aa43-f437-54af-a283-a4dd8287bf30","name":"F.406.F02 Бетон Норильский угольный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.406.F02.jpg","sha256":"b87afdfc989f076a2c70878427be991c8cab3ed6b63fbdf573b8c42dda53c0a8"},"a4f4498e-526f-593e-935b-2115b433d1f3":{"article":"LNEDS16F.410.F02","material_id":"4c940c61-5e62-5c68-ac99-7b5316aace49","name":"F.410.F02 Известняк Ленинградский дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.410.F02.jpg","sha256":"4986dc4a258f30efc27d37c224a9bc01aae4e9a89df5fe128fd450501fa66f99"},"a0778dfb-68d5-5ea0-bf35-117c45849a22":{"article":"LNEDS16F.412.F02","material_id":"6cde8c11-7abc-5048-be15-0158793feb44","name":"F.412.F02 Алебастр Павловский серебристый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.412.F02.jpg","sha256":"3e0e6ecc1b8289d639dfe0abf46dff9ab0b1d5245caf7ea356ac9055e5895d25"},"39321333-7f96-554b-978d-02703d348052":{"article":"LNEDS16F.413.F01","material_id":"ae727f4d-102f-53ca-9f1b-0323ce169377","name":"F.413.F01 Сплав Белгородский светлый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.413.F01.jpg","sha256":"01883091a612ed3055f6fee0d7c450ad8ee7125cab0c845eb176ad75ae52f687"},"8c5ff790-323b-5f3f-b044-c47213dd6b57":{"article":"LNEDS16F.414.F01","material_id":"68f4de1e-89bf-524d-ba06-1459ea58a0c7","name":"F.414.F01 Сплав Белгородский темный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.414.F01.jpg","sha256":"ed28afb044e8870376f744a5c64ddc75420ea7ddbd194e2816b45c46ede86cbe"},"663551e5-1f0c-51a1-b765-cca003fb3515":{"article":"LNEDS16F.416.F02","material_id":"580ead85-d015-5d03-87b5-63410dce1bf7","name":"F.416.F02 Сланец Алтайский снежный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.416.F02.jpg","sha256":"a152e6af5fc0dd0249854c246f73ec979cbc10cfc87adea7c01be056a6190984"},"45eb2463-5290-5705-87aa-20c8c959cd0f":{"article":"LNEDS16F.417.F02","material_id":"329f2a03-abec-520a-94e7-ba8212829993","name":"F.417.F02 Сланец Алтайский смоляной","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.417.F02.jpg","sha256":"a8612acec731294fb5ada090955d5dd1bb4d11283db767d88f9d7f5d4c9861c7"},"93899001-d35a-5082-8c58-82d85a0a0974":{"article":"LNEDS16F.434.F01","material_id":"bceeb383-62d2-56af-94d2-782f89e160f9","name":"F.434.F01 Цемент Вятский туманный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.434.F01.jpg","sha256":"0aa23c9c59f6973dac5647b8da3153a8790101da800f5df2e8fff28845c1b036"},"b0859512-250d-589b-adc1-3bcaf036a09e":{"article":"LNEDS16M.100.S01","material_id":"074b8ef3-4509-5ef6-8041-9a42b4d6e54f","name":"M.100.S01 Белый воздушный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.100.S01.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"65c01b86-1cf4-5379-b32a-67f682aa73a7":{"article":"LNEDS16M.100.S02","material_id":"4289aa74-7668-562b-8465-521f3f150622","name":"M.100.S02 Белый воздушный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый воздушный M.100.S02.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"6c818bba-205a-597f-baa1-6931917b9364":{"article":"LNEDS16M.100.S03","material_id":"ac13b4e5-a60f-5e43-b7b5-ec0e448bb8e6","name":"M.100.S03 Белый воздушный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый воздушный M.100.S03.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"75d9ab54-2f30-522a-b182-d32f03a395e0":{"article":"LNEDS16M.101.S01","material_id":"6ca229c9-6567-56d7-b94c-505a8a853186","name":"M.101.S01 Белый снежный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.101.S01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"a83bcf4f-9b07-543a-bd1c-023f1d593c3e":{"article":"LNEDS16M.101.S03","material_id":"810a69ef-67b2-50ec-a793-1bc59420d7f1","name":"M.101.S03 Белый снежный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.S03.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"ee70fee3-82a7-53f3-91fb-74840eed3446":{"article":"LNEDS16M.101.T01","material_id":"b61298cd-b7e7-54fd-88ed-37f626db1a5b","name":"M.101.T01 Белый снежный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.T01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"8a0039cf-d8d2-53f9-a447-3fc9357e2155":{"article":"LNEDS16M.101.W01","material_id":"f57d3edb-7a7b-5b76-8c1d-ec2f325b2c32","name":"M.101.W01 Белый снежный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.W01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"ad673f94-a671-537d-824b-581ad72f3f9c":{"article":"LNEDS16M.200.S01","material_id":"4a1b628d-1b0e-514e-b16a-905c3dcbf68a","name":"M.200.S01 Голубой пыльный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Голубой пыльный M.200.S01.jpg","sha256":"69a715fac0d9d0bda52ac212cfe5a8af5595e87efc815a92c94572d8e235fe57","expected_size_bytes":163437},"4f30513e-bf82-5f08-aa20-2da22853615a":{"article":"LNEDS16M.201.S01","material_id":"3cc2ec52-22ff-5e13-9590-749a51b98eab","name":"M.201.S01 Синий скалистый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий скалистый M.201.S01.jpg","sha256":"75f101722a336cf876205e76b21dc5ebf3947a54c87ea3a27b759332d0f06378","expected_size_bytes":163437},"ad82d3d7-0b9b-562e-9ac0-a14efba38d6a":{"article":"LNEDS16M.202.S01","material_id":"efd3556a-51dd-5d71-81e2-f049d5576778","name":"M.202.S01 Фиолетовый небесный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Фиолетовый небесный M.202.S01.jpg","sha256":"1244c7fe37334462d69670951a7714f99f9f5acf1c90594afc8c5a64a5bf2f0f","expected_size_bytes":269126},"68c22ded-20d5-593a-909a-6b4bd26d3eea":{"article":"LNEDS16M.203.S01","material_id":"4f759f89-c39e-55f2-a725-a5d2060c7d39","name":"M.203.S01 Синий дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий дымчатый M.203.S01.jpg","sha256":"b04e22353572d30744abc3564cd5d8267fc7fbbb4427941637cc8a6182a28d21","expected_size_bytes":591620},"c8a27f2a-b602-5547-81cb-24f955feaa98":{"article":"LNEDS16M.204.S01","material_id":"8b7d8ce5-1753-5cf2-a427-74c0458d063e","name":"M.204.S01 Синий пыльный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий пыльный M.204.S01.jpg","sha256":"91678cd88c19ba8056713fb8895650ef398c29e0e93a2a85c3082133954a9f8e","expected_size_bytes":24662},"711e0970-6280-55f4-8e89-582b6b4c82dc":{"article":"LNEDS16M.205.S01","material_id":"5ebf959a-c1a0-5c22-a6a1-045b4f227719","name":"M.205.S01 Синий кобальтовый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий кобальтовый M.205.S01.jpg","sha256":"3a975bffc17a67b877e057f6e0e511d291009901aaf56807ebe593bba63eb5da","expected_size_bytes":7632},"51631112-9410-58e6-9238-78677e35cfce":{"article":"LNEDS16M.206.S01","material_id":"37aa7c3d-34c6-58a9-99ae-8fbff0d02c86","name":"M.206.S01 Синий смоговый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий смоговый M.206.S01.jpg","sha256":"b63809d789fa0247fd1ee6c2b89a3ba40fcf2ab335a1c04cec786eeadd895f11","expected_size_bytes":33310},"554db76a-c910-5146-acea-67d6521f7b12":{"article":"LNEDS16M.326.S01","material_id":"47cbda66-c665-5a39-827a-c6f74ddb9768","name":"M.326.S01 Бежевый кашемировый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый кашемировый M.326.S01.jpg","sha256":"e837af9fc6a670035dd1aacb0f129dcdfb303cb0fd6bb158b0d987ba13b611a1","expected_size_bytes":163437},"92df1963-feec-54db-9455-fa0d72dc8d1a":{"article":"LNEDS16M.326.T01","material_id":"655a5cc6-fce1-535c-a170-da2d6ad3de23","name":"M.326.T01 Бежевый кашемировый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.326.T01.jpg","sha256":"e837af9fc6a670035dd1aacb0f129dcdfb303cb0fd6bb158b0d987ba13b611a1","expected_size_bytes":163437},"aec51fbd-96f2-5ccd-95e9-7224f19b8e87":{"article":"LNEDS16M.327.S01","material_id":"b511f418-5b01-5e6a-8842-5334e815dba2","name":"M.327.S01 Бежевый грозовой","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый грозовой M.327.S01.jpg","sha256":"bde5947dd50f90e215257e2c86be4a03635c9bf2d7631cf9819dcbb7be253d9f","expected_size_bytes":163438},"bd2467ed-2fc7-54e5-8bcd-038d7a7910e6":{"article":"LNEDS16M.328.S01","material_id":"a10aa6fc-6da2-56f8-a40b-af38bb1f0f71","name":"M.328.S01 Бежевый льняной","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый льняной M.328.S01.jpg","sha256":"dad96c6f13e73173d226d76e11a6f9cc849923fe0908eb75bb1c3fac49e99885","expected_size_bytes":163437},"674056dd-940d-57a3-a38c-300855c6347b":{"article":"LNEDS16M.329.S01","material_id":"4b918f94-fe9b-5cfb-a446-39332c4c056c","name":"M.329.S01 Бежевый зерно какао","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый зерно какао M.329.S01.jpg","sha256":"f6a4a5d3ac1d1016063ac3c4a4aca61b46f9e3936dfbefcd5f4212631e0233e9","expected_size_bytes":163437},"2069c002-9fd9-5aa3-9bfb-299f048073dc":{"article":"LNEDS16M.330.S01","material_id":"139b206a-d975-5058-9f17-94330b105574","name":"M.330.S01 Бежевый дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый дымчатый M.330.S01.jpg","sha256":"4bb02df8ac24f8a9cfeaab69b4aa808e3d4eff23750ceb45d49c7e033ff85ce8","expected_size_bytes":163437},"36aa8757-28d1-5a21-a8f5-dd84fc0f4df8":{"article":"LNEDS16M.334.S03","material_id":"95f7cbee-99c2-595c-b482-939eb5f8b56c","name":"M.334.S03 Бежевый песчаный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый песчаный M.334.S03.jpg","sha256":"4672d21c197bd7e48b4dc9beb34ed1582f9d97c7a96c34939ff39f991898ae1f","expected_size_bytes":9533},"3dac5208-8296-53f9-ae64-f63d78845fbf":{"article":"LNEDS16M.335.S01","material_id":"ad10df95-f3a0-5a1e-ba90-35f7e9d00407","name":"M.335.S01 Желтый лимонный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Желтый лимонный M.335.S01.jpg","sha256":"37ec9cb7d9f6cc61d4859ef2382a5ac062c7ab16f28197283bfe4fa9134c664a","expected_size_bytes":33417},"aac54934-67a4-5d78-8b89-0346ba4a104b":{"article":"LNEDS16M.338.S01","material_id":"1124490d-47e4-59c0-a55c-9f1640dda0e2","name":"M.338.S01 Бежевый кремовый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый кремовый M.338.S01.jpg","sha256":"20ff1d21d1d747891a9bf0e7a1a0bca4ff2d44ffbe6690524a0ae12ed4823816","expected_size_bytes":592696},"313687ad-d1ce-5e2d-bd68-baa2c4fa5205":{"article":"LNEDS16M.344.S01","material_id":"49036b41-d05b-5c49-923e-6a8043c9ed3b","name":"M.344.S01 Желтый лаймовый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Желтый лаймовый M.344.S01.jpg","sha256":"136b35c3d772182470dccf8f7fbbf8b0d5eca99f27f74439f9b5c05ca8155675","expected_size_bytes":592966},"c513f09d-827a-596e-a738-115baa135c44":{"article":"LNEDS16M.418.S01","material_id":"d1e0b323-ab7a-5d3b-96dd-a3f915388692","name":"M.418.S01 Серый туманный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый туманный M.418.S01.jpg","sha256":"144e4cf288fddda1e122c482b497a92ab93f33c456f789d41a0f1a3c5a258cc1","expected_size_bytes":163436},"c4664fd8-7a13-5de4-821c-c041978dfc91":{"article":"LNEDS16M.419.S01","material_id":"3b176037-c24f-5622-af45-324e7366add3","name":"M.419.S01 Серый галечный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый галечный M.419.S01.jpg","sha256":"c7213c47a9c540ee6182f9d04a738316626980156ef72ec1654cc523d8134791","expected_size_bytes":163436},"066f1923-4d9c-5ec6-a9f0-10ff20a40188":{"article":"LNEDS16M.420.S01","material_id":"eb39ac05-ff9f-505c-b4af-ceddd15eb626","name":"M.420.S01 Серый гранитный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый гранитный M.420.S01.jpg","sha256":"87e05aac5259f003795129e3109086908d4520c5511a61fae549302c5f4d3a11","expected_size_bytes":163436},"ae006ad8-fdaf-5522-afaa-224d26920736":{"article":"LNEDS16M.421.S01","material_id":"06a5819b-292e-5266-bfc0-7c1251a3749d","name":"M.421.S01 Серый доломитовый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый доломитовый M.421.S01.jpg","sha256":"266a88014153a8337d76bd91f7b34f1f4f1ef06bbaf5229d585a77c00eff8f0c","expected_size_bytes":163436},"78bc5877-971f-5fd5-9b83-5f73bea776b6":{"article":"LNEDS16M.422.S01","material_id":"b420b972-22aa-5048-bd42-7f5b45efa66a","name":"M.422.S01 Серый сажевый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый сажевый M.422.S01.jpg","sha256":"dfa0fa1da8ea18a06c63e6baecfbd767d5cfab672acaf2bf07536d85ed0f488f","expected_size_bytes":163437},"0ec2dc4f-a744-515f-9409-7cc6c7a18070":{"article":"LNEDS16M.423.S01","material_id":"5baed69a-3cfd-5d61-bf5e-a67baf9cb265","name":"M.423.S01 Серый графитовый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый графитовый M.423.S01.jpg","sha256":"158232930e0a80819217c04b2590cd2b77d6979db3fec8dbd4823c87e101cde9","expected_size_bytes":163437},"ed677aa8-1db5-5697-805a-3edd4224a36e":{"article":"LNEDS16M.423.T01","material_id":"13601ddd-513d-5a4b-93fd-af0392b65724","name":"M.423.T01 Серый графитовый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый графитовый M.423.T01.jpg","sha256":"158232930e0a80819217c04b2590cd2b77d6979db3fec8dbd4823c87e101cde9","expected_size_bytes":163437},"261dac01-789a-576b-b3c1-d3d8788c4035":{"article":"LNEDS16M.424.S01","material_id":"1e22d778-0076-535f-bede-1cc989f5c773","name":"M.424.S01 Серый пепельный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый пепельный M.424.S01.jpg","sha256":"6941153e7ebbdf894cbaf7dbfdc8799aa6f6c9156cd9913cf4b27eef0ebcd264","expected_size_bytes":163437},"88c8ee29-1624-5ad1-a21b-390b2bcb8011":{"article":"LNEDS16M.425.S01","material_id":"0d0e96c4-372a-5ae5-bb2f-cb2a41116fb7","name":"M.425.S01 Серый пасмурный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый пасмурный M.425.S01.jpg","sha256":"93edc3c1209806d1a9546a5e4fceb7bc0b8755c746dcf5cee316baf75bce9660","expected_size_bytes":163436},"4f547137-8cae-5818-a1ca-83686cf21867":{"article":"LNEDS16M.426.S01","material_id":"1af9b326-85ba-5575-9e04-8361bacc9985","name":"M.426.S01 Серый сумеречный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый сумеречный M.426.S01.jpg","sha256":"fbbf49ccc45a832b1f00aceafabf2fa485135fe135c4deeb3b7b3f5327d89991","expected_size_bytes":163436},"4d235ae6-6d2d-5f6d-b5b5-0b9caf9a5ed3":{"article":"LNEDS16M.427.S01","material_id":"3c80353e-c0d9-5a5a-8dd5-7e9e18278938","name":"M.427.S01 Серый вулканический","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый вулканический песок M.427.S01.jpg","sha256":"710d9cbb4be881633aa65d2a573f0cbd636863fc3350ea0db91f0c8e08bd1375","expected_size_bytes":163436},"f858f39f-d951-543a-a463-e2af862750b1":{"article":"LNEDS16M.428.S01","material_id":"11d996d2-efb0-5756-b013-e7a767d9d575","name":"M.428.S01 Серый древесный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый древесный M.428.S01.jpg","sha256":"0450529df1f922e27dec6406cf9d5eff58cea1f30ab83638887d882f20f740bb","expected_size_bytes":163436},"25368b13-5251-5b19-969a-39c9ac9205ef":{"article":"LNEDS16M.429.S01","material_id":"8249abce-dbd3-5fd2-8d6c-f6429256f86d","name":"M.429.S01 Серый кварцевый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый кварцевый M.429.S01.jpg","sha256":"99ecf973b2e32984efb026887516cfaa7ac0b1d64ddf9ed6921180331faf9661","expected_size_bytes":163437},"4ab2133a-6c38-59d2-a17f-35e4847b92be":{"article":"LNEDS16M.430.S01","material_id":"18ae152c-cc39-5ff2-9907-3ab5e1abfb58","name":"M.430.S01 Бежевый галечный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый галечный M.430.S01.jpg","sha256":"52fe1a01325305792f78e7b70aad205f8631b83a3c727532c74041c80074f2c8","expected_size_bytes":163437},"02fbdfb8-77d4-504f-b815-c147cd06a6d6":{"article":"LNEDS16M.431.S01","material_id":"b135bb01-dd4e-541e-8491-fb1369e14e09","name":"M.431.S01 Бежевый древесный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый древесный M.431.S01.jpg","sha256":"ebf364ddd198853b6920e1eb9fbcfdc3b8c36d0a9d5d78c0940388925ec9cc9f","expected_size_bytes":163437},"be43c179-4e76-5aad-b31d-c2d3bd4ce28c":{"article":"LNEDS16M.435.S01","material_id":"a252e0bc-662f-5a8c-b992-cdcfc85737f4","name":"М.435.S01 Серый бетонный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый бетонный М.435.S01.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"3a205330-1a85-5511-8793-c188e0bbf583":{"article":"LNEDS16M.435.S03","material_id":"b4de7ab1-030c-5026-abcd-4c9163fcf45e","name":"М.435.S03 Серый бетонный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\М.435.S03.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"28b9936f-318a-52ee-99e1-2b13b1582747":{"article":"LNEDS16M.435.W01","material_id":"d968b86f-622f-5aa1-973d-22883f516fe4","name":"М.435.W01 Серый бетонный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый бетонный М.435.W01.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"2f0359b0-a50a-5ca7-a4d3-8f9b13faacc1":{"article":"LNEDS16M.518.S01","material_id":"9e73fbd6-18d1-5f2d-87e7-f642a8975aea","name":"M.518.S01 Коричневый мускатный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Коричневый мускатный M.518.S01.jpg","sha256":"d3c2e8b1b730d53a2f90371cca3df93ddd8a806bcbd42b2c240dca345b4d4b77","expected_size_bytes":163437},"4937ad51-8d43-580f-b2a5-b79297e32026":{"article":"LNEDS16M.600.S01","material_id":"54d0bf5e-9742-5798-b151-4b12788aa9d7","name":"M.600.S01 Серый мостовой","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый мостовой M.600.S01.jpg","sha256":"78f3e538bac05b9e62766c7379d1d50a795c9eca1d14389823b5c3ce19f9a6d1","expected_size_bytes":163436},"42205098-d343-5db6-8591-01224470961d":{"article":"LNEDS16M.601.S01","material_id":"eb6415b8-0e0e-5dfc-bad5-1dd483b28d02","name":"M.601.S01 Зеленый чайный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый чайный M.601.S01.jpg","sha256":"054d709663b3ecbdb1f38a1a91801c4f15387db8150f3f424008a173989c4f41","expected_size_bytes":163438},"3a240d13-fb37-5e22-a4c9-3e1d38eb47fa":{"article":"LNEDS16M.602.S01","material_id":"550930b5-67e1-5690-8eba-d2a597601b04","name":"M.602.S01 Зеленый буковый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый буковый M.602.S01.jpg","sha256":"fcb5c816a24f34e5535f6f51953f5f46b7f16ce89a6f963c66f4f04f34be3d62","expected_size_bytes":163437},"c3585431-7bc6-5064-8b04-5d498aa9c892":{"article":"LNEDS16M.603.S01","material_id":"25183f94-8d8a-5a63-886a-d0bce244733e","name":"M.603.S01 Зеленый тростниковый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый тростниковый M.603.S01.jpg","sha256":"31383464de63c44fbc6a02e2d3f03f9c7f9149460d6410d307f2d68b7c00a159","expected_size_bytes":163437},"deead1c0-a73f-5307-8996-ecbcf7934475":{"article":"LNEDS16M.604.S01","material_id":"61edc3f3-f787-5316-b1a1-b861b04f9401","name":"M.604.S01 Зеленый еловый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый еловый M.604.S01.jpg","sha256":"27d6a69b432950b7424a9d79d0d00bef2474abde946ba82afc263b27342e5b75","expected_size_bytes":163437},"fab0982d-7207-5b5a-a893-f69010c7c015":{"article":"LNEDS16M.605.S01","material_id":"77305402-2b28-50e2-858c-cea9d2004f84","name":"M.605.S01 Зеленый мятный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый мятный M.605.S01.jpg","sha256":"d554f884acdc8b5110bb7462894070ef21d98b52ccfbadb702072ce7e0df576e","expected_size_bytes":9531},"e86847e1-7463-5f04-886a-58acfac0ff6e":{"article":"LNEDS16M.606.S01","material_id":"ece4622f-ba87-5524-bb7b-a3b8595c8a80","name":"M.606.S01 Зеленый ментоловый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый ментоловый M.606.S01.jpg","sha256":"953e7be9a84b283fd2d28e56082ecb90014a5e1f0e30e851ec55019411db2fe8","expected_size_bytes":16054},"2dc7a7d1-e52f-5229-80dd-47f3761dc4d1":{"article":"LNEDS16M.607.S01","material_id":"66b2b1c1-2bb9-556f-82be-cf7bc219238c","name":"M.607.S01 Зеленый ивовый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый ивовый M.607.S01.jpg","sha256":"dca2ad079f88f83d53109b09359e466b34814b9d2c0587d8f87d852c9da029f4","expected_size_bytes":9533},"7246371e-2973-55e3-b73e-c7d60cb6526f":{"article":"LNEDS16M.608.S01","material_id":"9892b5e4-2527-56f8-b95b-d89f02b87311","name":"M.608.S01 Голубой морской","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Голубой морской M.608.S01.jpg","sha256":"a56b1d80e9e482f40b7265f7ca48424d6337dad213dfdef631784d51796a6bc6","expected_size_bytes":634},"c685c12e-146f-5179-bd28-6d6e3220b973":{"article":"LNEDS16M.700.S01","material_id":"8cf60e10-90fb-5064-8fb4-2f6bac43a079","name":"M.700.S01 Розовый телесный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый телесный M.700.S01.jpg","sha256":"0880b22791c1c4573890fe10f3469e186f1756cd74f6684e5e0217aa2f0cc588","expected_size_bytes":592739},"efa063aa-7879-5a68-b37d-222c4f6e1e53":{"article":"LNEDS16M.701.S01","material_id":"c49d6ab0-52eb-561d-b350-8472c3fcb362","name":"M.701.S01 Розовый светозарный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый светозарный M.701.S01.jpg","sha256":"d32284084bbc89753c0aa7ddca60bad038dced2b8c7ed7eb08c5082040598871","expected_size_bytes":7632},"112bf8f2-f442-5c8a-ad2b-4be1877372ec":{"article":"LNEDS16M.702.S01","material_id":"072c3975-dd84-5612-a5b4-fd221f535448","name":"M.702.S01 Оранжевый цитрусовый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый цитрусовый M.702.S01.jpg","sha256":"40f64b83315ad4499a2c8b426bc9cea0cc132b662fb914ac5d9fc7c2645db77f","expected_size_bytes":593155},"96ca661a-b1f7-52c4-a1ed-1d2d54715cd7":{"article":"LNEDS16M.703.S01","material_id":"65fad620-3947-59a2-b24f-d7092dd5f271","name":"M.703.S01 Оранжевый коралловый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый коралловый M.703.S01.jpg","sha256":"dce7811b3db14bae3af5a6944c63fb79973a796d155e4d9e18bc5186ea112c2d","expected_size_bytes":593004},"8926e70f-ce9a-5a40-b034-d5f7901b7485":{"article":"LNEDS16M.704.S01","material_id":"b9ca6a11-4c61-5329-9f3e-f60458044020","name":"M.704.S01 Оранжевый огненный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый огненный M.704.S01.jpg","sha256":"7b2fdf7b17c0457412ff46036e6c16d8570c6f76b33a26ddb46494f0764db512","expected_size_bytes":593128},"86b7bfd7-9183-5b39-8605-ec0a235533a2":{"article":"LNEDS16M.705.S01","material_id":"94f958c4-4508-57d0-a8eb-6a590948c41a","name":"M.705.S01 Розовый маревый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый маревый M.705.S01.jpg","sha256":"b8de1c4c6f0a8348fad38e034324e8567504ddb6a3926d5dc46d4005e7ee9142","expected_size_bytes":269580},"c19d1e34-34ca-5745-97aa-4d302e9b65de":{"article":"LNEDS16M.706.S01","material_id":"0b0d4677-384a-5aa2-a5b6-4883ae827cc9","name":"M.706.S01 Фиолетовый зимний","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Фиолетовый зимний M.706.S01.jpg","sha256":"56bfe96fe5fd971fa796c6fa9274e1f4f3417aa4d50e872f9badab3261b2775b","expected_size_bytes":12875},"b455a560-d3bc-50f1-b09d-d92da08c2a08":{"article":"LNEDS16M.707.S01","material_id":"bae9ff4f-d83f-5e47-9718-c42e5bed5d7d","name":"M.707.S01 Терракотовый ореховый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Терракотовый ореховый M.707.S01.jpg","sha256":"f33c9bc8bb843c63d1cf857e676858d1a7ef7e3bf333ad9d4b089fcb2bcd8d2a","expected_size_bytes":282779},"d0641740-6685-543f-848d-d237ced5a7b8":{"article":"LNEDS16M.708.S01","material_id":"620a589e-c7b1-55c6-bd72-5cce5758e452","name":"M.708.S01 Каштановый чайный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Каштановый чайный M.708.S01.jpg","sha256":"1915c12adb1afccb50274818eb7e27b0039a4e20dbcc107192267906b08210a0","expected_size_bytes":662},"235e73d4-0ace-5f48-9b83-c651a8c28cb2":{"article":"LNEDS16M.709.S01","material_id":"e40b04c5-f155-54ed-ae05-6936e98aa018","name":"M.709.S01 Розовый древесный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый древесный M.709.S01.jpg","sha256":"03bf4c1037335e55f8fe2468250ac1402c0799d0637669b2f6fb22e4657af8f4","expected_size_bytes":594},"d733e002-b821-517c-b940-262422dd30f1":{"article":"LNEDS16M.900.S01","material_id":"92b66c88-68b9-5b03-9658-286869af0770","name":"M.900.S01 Черный шунгитовый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Черный шунгитовый M.900.S01.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"dcf8c402-439a-5a89-87bf-fe19c88aa68f":{"article":"LNEDS16M.900.S03","material_id":"88197842-61a6-5f6b-ba45-323d899cc6ed","name":"M.900.S03 Черный шунгитовый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.900.S03.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"0187530a-6047-5fb5-900f-1945390652e1":{"article":"LNEDS16M.900.W01","material_id":"69f358e9-0d39-5f1b-9f32-9f19c4f13849","name":"M.900.W01 Черный шунгитовый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Черный шунгитовый M.900.W01.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"4a88b306-428b-51a0-b361-16dac4bb095e":{"article":"LNEDS22D.300.W01","material_id":"635fc204-f7b8-508c-a1b7-8b59491f8c5b","name":"D.300.W01 Орех Ставропольский ванильный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.300.W01.jpg","sha256":"314d1ac51c7e7f54af768209eba18ce933a7692e02fda6b494919daa14b49faf"},"15f4ef55-dbee-5488-8eda-534d190d4c2a":{"article":"LNEDS22D.301.W04","material_id":"6a564262-96d6-5a1f-b4cc-f9d94b1d5471","name":"D.301.W04 Дуб Уральский ячменный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.301.W04.jpg","sha256":"b4364c9b4e8b6ab4a4dc7f31d43317bbf9cfc784584079942f9b060d504bb9ee"},"1ee64d7e-d452-50c6-b45d-4c1f531db2aa":{"article":"LNEDS22D.302.W04","material_id":"ba4d470a-441e-59f1-a59f-95cb354637ed","name":"D.302.W04 Дуб Уральский какао","thickness":22,"length":2800,"width":2070,"relative_path":"D.302 W04.png","sha256":"5b0b13fecb9953a02a83adc3d6af9e12229f8c6df3bccb2c3a0b364a13aff39b"},"ac9b4169-1eb3-5eb8-b6e4-11d368b51324":{"article":"LNEDS22D.303.W04","material_id":"c401e002-038e-56cd-9faf-49ab24e293a4","name":"D.303.W04 Дуб Астраханский белёный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.303.W04.jpg","sha256":"ff0acf3559d90d87f4849dab843aabedb6d4fe091c715248a179bafed52558ce"},"adc96117-0f34-5ea1-b256-3f36e8e0d9d3":{"article":"LNEDS22D.304.W04","material_id":"036c7b98-bf09-554e-927a-ace2084fd640","name":"D.304.W04 Дуб Астраханский ржаной","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.304.W04.jpg","sha256":"0e818c01c7c99702d14ca2c508ec27751eeb050335840b80f403053e16403c53"},"cd4e6a6d-b204-5a9e-a39f-b6fbc86e71af":{"article":"LNEDS22D.305.W01","material_id":"c960bd63-6987-57a6-b7f3-304b5b988d63","name":"D.305.W01 Ясень Тверской льняной","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.305.W01.jpg","sha256":"a186ce6878bff9416f42f3122127717557ff38d7cbb36341643d78ca7ded44c1"},"511edaaf-7e07-5f2e-aa0f-3d5ebfa0d9ff":{"article":"LNEDS22D.306.W01","material_id":"7a650a32-c201-5eb2-a781-1f635eb9259e","name":"D.306.W01 Ясень Тверской ржаной","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.306.W01.jpg","sha256":"5f596a043b33982bf13a5555c0ce6b4d54f7926b4192bdb2de6cd0744d8aeef2"},"6b1af872-e051-5596-9fc4-cfb88831ca7a":{"article":"LNEDS22D.307.W01","material_id":"6a1d1b1e-addc-59ba-91dd-ea468c94a13a","name":"D.307.W01 Орех Ставропольский дымчатый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.307.W01.jpg","sha256":"fd9374220abb0b3072693ecb7203e038dc5dbd619a656a99d3e09c50480e802b"},"089330c3-20b1-51b4-baad-1285654511df":{"article":"LNEDS22D.308.W04","material_id":"2e8705d6-b909-525f-8568-45351f06c9ea","name":"D.308.W04 Дуб Ладожский ржаной","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.308.W04.jpg","sha256":"4667d275479892b205dd7a64dd872804fd4e28daed731f1185667d4f46f1b120"},"8a4b2f51-51a6-5572-aac9-50a1f134bbae":{"article":"LNEDS22D.309.S01","material_id":"08d56da2-91c4-5b28-a187-b69c6750eab9","name":"D.309.S01 Дуб Елецкий гречишный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.309.S01.jpg","sha256":"2e582bfe607c1ed0255cc89b46435d8441f130dd05239059b6da386140aa5b6f"},"b123d988-12e7-5047-bfcb-e7a7b7ebbf05":{"article":"LNEDS22D.310.S01","material_id":"4df41137-4a76-51bd-b9bd-ffad211d8778","name":"D.310.S01 Бук Калининградский гречишный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.310.S01.jpg","sha256":"09626aeb8d8e69cf6c332e89005d9d753312e961028541abbb0dcc5080f5fc4f"},"0a5b00c6-ddb1-5f39-9670-c3a1d2dc7a2c":{"article":"LNEDS22D.311.W01","material_id":"edafbe2e-844a-5bce-9347-e584fc528975","name":"D.311.W01 Вяз Ирбитский дымчатый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.311.W01.jpg","sha256":"e984c6cf8407ab390a191932b639a618d404e2042b32b8fce5838c86ea598221"},"6acfe8ac-c66f-5a9e-9f5c-3bcbc231b9a8":{"article":"LNEDS22D.312.W01","material_id":"f826d96e-e4f8-5a9f-903b-8f05eeec0cc1","name":"D.312.W01 Лиственница Байкальская пшеничная","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.312.W01.jpg","sha256":"6119c6744f1d997e9e9ba953ba92291d1a2fb55561ab994220d890a6f4b5f5ea"},"6435eb08-0c57-55ce-a72e-4f00b34a1495":{"article":"LNEDS22D.313.S01","material_id":"0e3dc88b-018b-561e-872d-cdf0dda0407b","name":"D.313.S01 Каштан Черноморский мокко","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.313.S01.jpg","sha256":"af8e7ca03f51629a8b817db0390f5e0759f115d586663e3d1bd08a242fff0d48"},"2532e5c7-2237-5746-a9de-71c4596f42f9":{"article":"LNEDS22D.314.W01","material_id":"cbbd3cc2-8de3-5c67-8370-908aad8a3a04","name":"D.314.W01 Каштан Адыгейский пшеничный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.314.W01.jpg","sha256":"c8af38337ccb5e5287b654dcde0b59dfb6ca782e3641ef3fcd69db8e103bf86c"},"66389273-7e70-5fce-a183-7bbf6df4e650":{"article":"LNEDS22D.315.S01","material_id":"8fb9b76a-28f0-5339-9787-4e8b3cd726d4","name":"D.315.S01 Каштан Краснодарский гречишный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.315.S01.jpg","sha256":"a557847b1ccccf6b1c56dd75d5a88dd34aa6a4116d67d0eba76f5a14e7e52101"},"da6bc0e0-6942-5557-9ca5-4cf6dab00a63":{"article":"LNEDS22D.316.W01","material_id":"9717245f-d359-52ab-ac11-b6aa04baee87","name":"D.316.W01 Дуб Владикавказский пшеничный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.316.W01.jpg","sha256":"4a8464b23858c9ba866c9615cd2d6f6f93a071cffdf201f013033c9697789121"},"aa4c0338-21b6-5d59-bf5d-9bbd053b4b77":{"article":"LNEDS22D.317.S01","material_id":"b46cc804-815a-589e-90fe-6972bb0a3aa9","name":"D.317.S01 Дуб Елецкий пшеничный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.317.S01.jpg","sha256":"db62b44ec2c612332939196df88b4014959bc0d59fb4e928fee327c53e87b20e"},"ea8f13d7-289f-5115-a2c1-0161eee987a6":{"article":"LNEDS22D.318.S01","material_id":"c9c2b2d6-fab5-5475-97d6-d8b438a0ff4f","name":"D.318.S01 Дуб Печорский ячменный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.318.S01.jpg","sha256":"c8aa4da429e05070468527b47a2831a534a1718554bdf7a46d5b5a2e8f106efe"},"30810832-99db-5bb0-91fd-6752304230b8":{"article":"LNEDS22D.321.S01","material_id":"b3807ba5-3622-5aba-8848-1afb1593ae43","name":"D.321.S01 Бук  Калининградский мокко","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.321.S01.jpg","sha256":"e784ae0f15d3c58e2b9d758ae0501b36311a883448a8497e76753ffba6a2a5d7"},"cbba7c64-c006-5ce8-aec8-b15de20ff6e7":{"article":"LNEDS22D.332.W01","material_id":"c7e45c02-4477-5af0-9f71-0de88805876f","name":"D.332.W01 Сосна Выборгская глиняная","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.332.W01.jpg","sha256":"e84a5a6374b401fd6bd041327d13f108bea4e79e7168f76b12c631e3244ece56"},"0082a0a8-5608-5605-a997-6686a0eeac87":{"article":"LNEDS22D.333.S01","material_id":"45330aed-96d1-55d9-8000-e57cee17a5c7","name":"D.333.S01 Яблоня Кубанская снежная","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.333.S01.jpg","sha256":"fc9d478b251ece1b4ecb4f40e94d833d35474846f9c9bb838e361fc22d307c5b"},"f336d322-d50d-5162-8939-6c65b658c4ed":{"article":"LNEDS22D.339.F02","material_id":"73820f75-616a-5048-b7d9-713038e07347","name":"D.339.F02 Сосна Мурманская снежная","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.339.F02.jpg","sha256":"b525524ddb435cdd22291662494b173d6dff352db78d19c49ba837cb2d7da951"},"b0ca5a4b-8114-5fb3-a272-61aacf969aa4":{"article":"LNEDS22D.340.S01","material_id":"69be6f8c-01dd-5e3d-8859-8320de6ddb63","name":"D.340.S01 Магнолия Курильская ванильная","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.340.S01.jpg","sha256":"7ca240d76cf1bf0c5209fd01a6341f76f0f89cb4452b9299a3e586a6a3a5deb2"},"838591e6-a1ab-50e9-9d68-3b9baefdd39e":{"article":"LNEDS22D.341.W01","material_id":"5f7cb206-e14a-5cf5-ada1-b32e54fe1dc7","name":"D.341.W01 Дуб Коломенский молочный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.341.W01.jpg","sha256":"128d1059f337ab081f315de8528d5600ac6094d0b80ec0ae09cf14034ea0c7b4"},"a7419ab2-6f31-50b0-b975-f04c27d3dfa3":{"article":"LNEDS22D.343.W04","material_id":"87f7eb0f-0e34-5158-bd43-0e1a98ba2edb","name":"D.343.W04 Дуб Суздальский молочный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.343.W04.jpg","sha256":"2337da575abb18896fe496d959d8df135f2707e26c3eb040e7003f1371f7112c"},"5ad16b5a-580e-5184-9294-17c1e3008f1b":{"article":"LNEDS22D.348.W04","material_id":"6b5d6a4e-a8b1-53d9-9599-eb97ce850e43","name":"D.348.W04 Дуб Никольский белёный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.348.W04.jpg","sha256":"2c66e51aa1c3259fd809d7f6b83fecfe3e2a399ab1bebb6b0be70b66d6f6ac69"},"d12bc2b5-bb16-5dd8-95da-6490947edcaf":{"article":"LNEDS22D.349.W01","material_id":"a2e9f692-86a3-5f77-a9e4-0076dacff2c2","name":"D.349.W01 Тик Белогорский дымчатый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.349.W01.jpg","sha256":"a7e8b78039a650ac0c7c6bec5c120bb0a27ae1a346607dbd00d91641239ba1c6"},"d59ce22c-e0d0-5bae-a153-5fa19fd3c3c6":{"article":"LNEDS22D.401.F02","material_id":"a71481ee-4824-5193-9cae-2454f7c00cb6","name":"D.401.F02 Орех Ростовский платиновый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.401.F02.jpg","sha256":"4baf2857d30ba4a432be8e9f529160ae0003c550159534d9dab301be75e60b05"},"541426d2-30e7-535d-9fb2-204c6cb5ab6e":{"article":"LNEDS22D.402.W01","material_id":"1df50241-6c34-5a80-b285-f35fc1349e9e","name":"D.402.W01 Кедр Енисейский дымчатый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.402.W01.jpg","sha256":"f6c7475adbf10dd21ab45df8adb20360bf2a8f6e97f4e635a331d49c0933bd23"},"e5e6e408-8f06-584c-975a-ae02ed4bc454":{"article":"LNEDS22D.403.S01","material_id":"f7b2c9b6-8e61-5b16-aa46-4fedc1da49fc","name":"D.403.S01 Дуб Елецкий дымчатый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.403.S01.jpg","sha256":"ea00bdfc02095f2f3f79e58d0d548af024bc737141ad24ce688d75b514fb28a8"},"77eb544b-f713-5e22-a265-195365556109":{"article":"LNEDS22D.408.W04","material_id":"d1d432a1-a3b2-524c-90f9-9d73e39d220d","name":"D.408.W04 Дуб Муромский какао","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.408.W04.jpg","sha256":"95fcfbd2e19f52e97f1450f3ccb4a5332a9a02397f47abb42bb43969e7f8a2fd"},"b9815f3c-5e6b-5b43-97d8-3d71a3668baf":{"article":"LNEDS22D.409.W04","material_id":"8fdaa3f6-b210-53b3-b275-cbb71ce06941","name":"D.409.W04 Дуб Подмосковный снежный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.409.W04.jpg","sha256":"073d9facc1dc876909e60faa42c11b7ea7ae85812df783a0db4e579687c4baf5"},"0c3045d3-bf9e-5773-8876-17136a46caa2":{"article":"LNEDS22D.433.W01","material_id":"055b497b-d55f-54e9-83b5-54a2d1d24d00","name":"D.433.W01 Сосна Выборгская ванильная","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.433.W01.jpg","sha256":"ee3e7b1e818e8686504e457fef4dc82b1c02198be6a8dfd5dd13a97442939fc2"},"6ddcd5a8-d7f1-56e3-a76d-fcc85cfcef02":{"article":"LNEDS22D.500.S01","material_id":"f4a325ad-3c56-5c8d-86a9-891ac508010d","name":"D.500.S01 Орех Ростовский гречишный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.500.S01.jpg","sha256":"7ae3d9610ebf9cf3a14e088e967c05957b9a6026a3b1ff3a936533d25703b18e"},"e02ef831-a4f6-5181-b776-3ef43a65c66c":{"article":"LNEDS22D.501.F02","material_id":"f836cc1f-e07c-5960-9515-c3667320bed8","name":"D.501.F02 Дуб Волгоградский лакричный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.501.F02.jpg","sha256":"22c0badddbd40946ec16f3d82707f2ca60274eb8e39fd17fa69abe6daa12add9"},"7e24f3fc-cd5d-5788-a250-728745235f24":{"article":"LNEDS22D.502.W01","material_id":"b0dfbe4a-4d57-529e-8cf5-85ebd66ef013","name":"D.502.W01 Ясень Тверской лакричный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.502.W01.jpg","sha256":"769e549284b8436694f0ac0fca3683163e559c50d3b062d92829c55930301156"},"b7392e33-b6c0-5bec-a2c5-2bafb8662930":{"article":"LNEDS22D.503.F02","material_id":"beea12d0-ab9a-540a-a14d-5d4a1f3373fe","name":"D.503.F02 Ель Дагестанская шоколадная","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.503.F02.jpg","sha256":"6c07e6e6070ee3a440091c3c021039c381b38831032cb1b94842374b47d6db84"},"0c6f8a97-6764-5f63-bd48-cc0f93aacee6":{"article":"LNEDS22D.504.S01","material_id":"145c9193-166c-5dc3-932e-aabd426276f3","name":"D.504.S01 Каштан Черноморский шоколадный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.504.S01.jpg","sha256":"59f293d667cb96b1161caf03efa39bdd2d78c68944b9b75c2a6c31cd07981746"},"f9926b77-fcda-5079-9759-b4ca2ee0ebdf":{"article":"LNEDS22D.505.W01","material_id":"491163e3-b694-5ca5-b05b-dafca599f6a3","name":"D.505.W01 Каштан Поволжский шоколадный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.505.W01.jpg","sha256":"daea603612b6dcc3eab4be12396a97fb50ae2f88a274018e60c24e1fda9e4a3a"},"25eb286e-e9d1-5051-b325-04517c66e2ad":{"article":"LNEDS22D.506.W04","material_id":"83afb13e-d3b9-5ca3-bb09-ed58df45a6e2","name":"D.506.W04 Дуб Старооскольский гречишный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.506.W04.jpg","sha256":"29ca04f53a5ecb55c6300b4a09797afdc7a6d3189a3840e0e8388ab2d475ad9b"},"a3e3e1c5-976e-575b-a177-05d24c08d79b":{"article":"LNEDS22D.507.S01","material_id":"834036bf-bff0-5595-a957-53fc7f167dd8","name":"D.507.S01 Орех Светлоградский какао","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.507.S01.jpg","sha256":"761e99ebade02a33b48cd4d523b888c64eac9538c9d7d79feb066129ce0d974e"},"366fc5aa-67b9-5def-8c24-13cc7b75365f":{"article":"LNEDS22D.512.W04","material_id":"8b4e173a-c2b7-5954-80e1-5af3b413fad0","name":"D.512.W04 Дуб Казанский глиняный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.512.W04.jpg","sha256":"1ca0867a54b60bf30bd8f6e0f52d1fd5f907ebe5c283419829c27b3eb535ff23"},"60c2b10a-7c84-5c80-8d66-ed6f15e3273a":{"article":"LNEDS22D.513.S01","material_id":"62d6d5e9-462f-5888-86ea-8e88671cbb74","name":"D.513.S01 Дуб Печорский кофейный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.513.S01.jpg","sha256":"9c5db62216e12a87fb5f40af9f1ec7fde35f6762ddc1f7ed8a96754361dfa2a2"},"01b9c13c-c57b-5f57-81e2-8811245f5a94":{"article":"LNEDS22D.514.W04","material_id":"f31cb23f-6dca-5f9c-b769-d9c36e71d9e0","name":"D.514.W04 Дуб Владимирский ржаной","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.514.W04.jpg","sha256":"9b07d6fc520008b09c993f1ac4d1101da81f02ed68b616a9092f19f71de3bbda"},"a2fd0f30-6c0e-55ef-9187-5049a07e7679":{"article":"LNEDS22D.516.W04","material_id":"5dd1dae6-6278-5f51-9a09-1d38cc4215b4","name":"D.516.W04 Дуб Савинский шоколадный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.516.W04.jpg","sha256":"a47fcdd88a2398555abc3031a295b418777b5419dc89e59dd956a7b932b71dc0"},"0065b4f1-f6ff-5bd8-8cf9-d6447ecec80f":{"article":"LNEDS22D.517.W04","material_id":"93f6eb8e-dddf-5ba1-8300-fdef20173806","name":"D.517.W04 Дуб Муромский глиняный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.517.W04.jpg","sha256":"6813fb0ad8ec3a1f0ea0238adb19334fefa9cae8b4d75e53eee3fe9d380c2edd"},"b771da49-d86e-5531-a569-0eff87f36d1d":{"article":"LNEDS22D.519.S01","material_id":"625568ef-d3f3-542d-a238-e44af6be79ad","name":"D.519.S01 Орех Ростовский глиняный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.519.S01.jpg","sha256":"824b3103b5f73e57016802d4f4889e373ba707601deacf01859d94cd71c8b2c0"},"6e1aac5b-e8c8-5f8f-8747-eba6b4a789e2":{"article":"LNEDS22D.520.W04","material_id":"3c448380-406f-549f-9a17-c60958b85079","name":"D.520.W04 Дуб Уральский гречишный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.520.W04.jpg","sha256":"e9745e62ae18bd7147751bb1c9e3f51f25f4dba222de277de6b51f77fa4c6fb5"},"45b7f979-04d7-5dc0-9b4b-51ca8e2a483c":{"article":"LNEDS22D.522.W04","material_id":"61c3557c-6528-5073-b1e8-e0055fe3dc63","name":"D.522.W04 Дуб Орский никелевый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.522.W04.jpg","sha256":"bab282d5dd096e08bc5d99c6eb83ee3a63b70c86f7b4933480669afc8ea0667a"},"c0a42820-d7c3-5982-812f-696004b21089":{"article":"LNEDS22D.523.W01","material_id":"a1e76a16-0db0-5720-be70-d16fd0f360a4","name":"D.523.W01 Каштан Поволжский глиняный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.523.W01.jpg","sha256":"bc34861289f097d8b61e7a1fe3c1ffe73a2e44c0fba96f05cba6578a25a5cbfa"},"b63b27a9-c805-58a9-9f7c-8fb0d50eb960":{"article":"LNEDS22D.524.S01","material_id":"e0a5f198-0bf1-5046-b718-87dc2172acb9","name":"D.524.S01 Орех Ставропольский какао","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.524.S01.jpg","sha256":"2023e9d6dcef310eedb78eb60c3b7648806464624d256b07732a67404eb1b9ec"},"0dc44b70-7461-5658-bd26-7ccede2d9e46":{"article":"LNEDS22F.323.T01","material_id":"860d5fe4-9328-552d-829e-a0a7eefb87b9","name":"F.323.T01 Мережка Московская льняная","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.323.T01.jpg","sha256":"e732de9169ef2c519bfc834fd6d45beee82e93eba2122aa1ae5817d3c78231f3"},"44fcb2cc-7b9e-56cd-b177-11c723c914f4":{"article":"LNEDS22F.324.T01","material_id":"d3f9a4c7-2938-5666-9b82-344f5d4c54d7","name":"F.324.T01 Лён Тверской молочный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.324.T01.jpg","sha256":"467b09397f1a975cdb92ed2cac88e2df8bc8bcea734d65688c4cae4a9ec5b6e2"},"b6c61c47-8248-5c03-81cf-bbf9fe161ba0":{"article":"LNEDS22F.336.M01","material_id":"301bb2e4-a92e-5aa2-bbc0-99aa88fc05ae","name":"F.336.M01 Латунь Барнаульская сатинированная","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.336.M01.jpg","sha256":"a294ca151fb6b62bb218e8b452dd38bede2d112b8f26cab2679d8ba37f045e81"},"249d588a-5423-5e85-98a5-13f1888cf367":{"article":"LNEDS22F.337.S02","material_id":"65a77a9c-4b31-5ae7-90dd-7e0419217b5d","name":"F.337.S02 Монисто Марийское бронзовое","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.337.S02.jpg","sha256":"5893657ceb1df562d02baabb04398f145574cef7c9b75e09dd8b5e8cdf258bcd","expected_size_bytes":5754411},"c871b7ce-abcc-55c4-938b-a1e935b42e20":{"article":"LNEDS22F.345.F02","material_id":"b802ba77-3754-5bec-80d0-199ec682f8d6","name":"F.345.F02 Кварц Петрозаводский дымчатый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Кварц Петрозаводский дымчатый F.345.F02.jpg","sha256":"c78be591af15cf41b78cc72d1f4d8a5751ed3f2e90743f135f69714b1a1c35bd"},"f421e604-ae35-5346-83d6-6d24bc5a634e":{"article":"LNEDS22F.346.M01","material_id":"1c841751-7538-5b3e-88f7-80c48ba19606","name":"F.346.M01 Золото Амурское белое","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.346.M01.jpg","sha256":"3870f07350540dc921f9c435840a2e0364828e7a68da3e7fc41691ec71996e24"},"58788a76-7fa8-594a-bb8f-64d34684d7e2":{"article":"LNEDS22F.347.M01","material_id":"fbd1c52d-efbf-5c58-bc6d-da85a8f3c054","name":"F.347.M01 Золото Амурское розовое","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.347.M01.jpg","sha256":"d35f4bb9ddc5ea1edcbd577af54976eccbd72df87f33e5e7604e6ac3bd28cdcb"},"82889f2f-2c16-56ad-9428-73857b70ad01":{"article":"LNEDS22F.400.M01","material_id":"39ffcfa7-2a76-5ee5-a8e6-6d057053d0de","name":"F.400.M01 Серебро Чукотское черное","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.400.M01.jpg","sha256":"54d81582c8c29f75a02442b2316dd824bc03aaa9755a39ed240250e9cb25fdc8"},"05bb0fda-23c1-5810-8168-80be6aa492e4":{"article":"LNEDS22F.404.T01","material_id":"c896117d-e732-587c-9181-d5d2ad63fee5","name":"F.404.T01 Лён Тверской серый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.404.T01.jpg","sha256":"39325042e4482d249aa2329326184aaf6c079db52c127b55856e9192f9d7af51"},"d3982e0b-2653-5f8d-ad47-83409c35912a":{"article":"LNEDS22F.405.M01","material_id":"23fa06a8-7543-5fe4-bcf0-8310e750062f","name":"F.405.M01 Серебро Чукотское дымчатое","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.405.M01.jpg","sha256":"28b8a57db0bc6fb520cde0fd113f29aaeb77fd4601dcea76eaaf41dc428a7950"},"91bd5847-1427-51c9-9dc2-f00093da5aca":{"article":"LNEDS22F.406.F02","material_id":"e14c5cc8-be0a-5149-9a01-759cb129e2cb","name":"F.406.F02 Бетон Норильский угольный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.406.F02.jpg","sha256":"b87afdfc989f076a2c70878427be991c8cab3ed6b63fbdf573b8c42dda53c0a8"},"93eb28d2-e481-51af-aac6-ded90644da64":{"article":"LNEDS22F.410.F02","material_id":"725bec7a-0ded-5aa0-b8f8-ae37216050cd","name":"F.410.F02 Известняк Ленинградский дымчатый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.410.F02.jpg","sha256":"4986dc4a258f30efc27d37c224a9bc01aae4e9a89df5fe128fd450501fa66f99"},"9814f4c0-5645-5b2e-93bc-29cf3a8f5595":{"article":"LNEDS22F.412.F02","material_id":"bb92fe5b-3e10-5a2b-a9f3-6fb08792f11d","name":"F.412.F02 Алебастр Павловский серебристый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.412.F02.jpg","sha256":"3e0e6ecc1b8289d639dfe0abf46dff9ab0b1d5245caf7ea356ac9055e5895d25"},"d50678d6-8543-509b-977d-8705688ecc55":{"article":"LNEDS22F.413.F01","material_id":"625bee69-015a-5158-896d-de7f43e82746","name":"F.413.F01 Сплав Белгородский светлый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.413.F01.jpg","sha256":"01883091a612ed3055f6fee0d7c450ad8ee7125cab0c845eb176ad75ae52f687"},"eb6d0fd3-e6c3-5d3d-88b7-b0729845b6ef":{"article":"LNEDS22F.414.F01","material_id":"9b176fff-bbbf-58dc-bea4-871c9e5a0a6b","name":"F.414.F01 Сплав Белгородский темный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.414.F01.jpg","sha256":"ed28afb044e8870376f744a5c64ddc75420ea7ddbd194e2816b45c46ede86cbe"},"64eb50d1-d83c-5e53-9e86-6b8bbf84e61d":{"article":"LNEDS22F.416.F02","material_id":"46db478f-5e64-5036-88e3-5074a2ce8d18","name":"F.416.F02 Сланец Алтайский снежный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.416.F02.jpg","sha256":"a152e6af5fc0dd0249854c246f73ec979cbc10cfc87adea7c01be056a6190984"},"a91cae24-b232-5d50-af29-18b7c3fae4a0":{"article":"LNEDS22F.417.F02","material_id":"858213ca-2f96-5318-bcb9-316d4e1c8224","name":"F.417.F02 Сланец Алтайский смоляной","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.417.F02.jpg","sha256":"a8612acec731294fb5ada090955d5dd1bb4d11283db767d88f9d7f5d4c9861c7"},"a4d301c7-1431-5392-82c3-373c22c7a9a2":{"article":"LNEDS22F.434.F01","material_id":"86c2dbca-dfc8-5f2d-8f3c-bbb9c7c7b559","name":"F.434.F01 Цемент Вятский туманный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.434.F01.jpg","sha256":"0aa23c9c59f6973dac5647b8da3153a8790101da800f5df2e8fff28845c1b036"},"3e098af4-a424-55f6-a476-f4fe615744e7":{"article":"LNEDS22M.100.S01","material_id":"8b749898-1e9b-5dbe-ac29-72c69e4579ca","name":"M.100.S01 Белый воздушный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.100.S01.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"be755f5a-7d4d-58a5-9cad-999771ae2a4d":{"article":"LNEDS22M.100.S02","material_id":"f5446364-3e5d-5a56-a46a-741b268de8bd","name":"M.100.S02 Белый воздушный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый воздушный M.100.S02.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"d604fa26-578c-5374-b6ec-04c787ea6925":{"article":"LNEDS22M.100.S03","material_id":"9087029f-af26-5594-a787-47075df027f6","name":"M.100.S03 Белый воздушный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый воздушный M.100.S03.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"d8243410-61c6-50ec-b1c7-96407fda5905":{"article":"LNEDS22M.101.S01","material_id":"9e5c8c40-0bb7-5d69-8384-89ea4669fe8a","name":"M.101.S01 Белый снежный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.101.S01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"1bba4781-5d8e-51fc-bb1a-7c4a653af5db":{"article":"LNEDS22M.101.S03","material_id":"58dd261e-f4ca-5f4b-acb1-c4f5f2e08bd7","name":"M.101.S03 Белый снежный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.S03.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"4144cdf5-039d-5b36-ac1e-110b91d562da":{"article":"LNEDS22M.101.T01","material_id":"dee2704e-e338-521d-8d87-bf18ca7e4239","name":"M.101.T01 Белый снежный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.T01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"395109f6-17b2-55a4-9a1c-1835157b620c":{"article":"LNEDS22M.101.W01","material_id":"7a910b0f-286f-5235-8010-cdc3f831718d","name":"M.101.W01 Белый снежный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.W01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"8bfe5515-3600-5ca0-b5bc-32d84fc3bbc8":{"article":"LNEDS22M.200.S01","material_id":"f32c305a-9230-581d-be6d-18b1a42c1c35","name":"M.200.S01 Голубой пыльный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Голубой пыльный M.200.S01.jpg","sha256":"69a715fac0d9d0bda52ac212cfe5a8af5595e87efc815a92c94572d8e235fe57","expected_size_bytes":163437},"aff36e8a-fc2f-5254-92fd-b8e5f211c3d8":{"article":"LNEDS22M.201.S01","material_id":"c355d0cd-2539-5e6d-81f5-e734722c3c4b","name":"M.201.S01 Синий скалистый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий скалистый M.201.S01.jpg","sha256":"75f101722a336cf876205e76b21dc5ebf3947a54c87ea3a27b759332d0f06378","expected_size_bytes":163437},"cf59ae14-2525-560b-815f-48d30f66e245":{"article":"LNEDS22M.202.S01","material_id":"0de9cb09-60d9-5bbf-9141-0b0816eef40a","name":"M.202.S01 Фиолетовый небесный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Фиолетовый небесный M.202.S01.jpg","sha256":"1244c7fe37334462d69670951a7714f99f9f5acf1c90594afc8c5a64a5bf2f0f","expected_size_bytes":269126},"fccda3ad-3289-5c45-957d-e4ea156e18eb":{"article":"LNEDS22M.203.S01","material_id":"40f0b706-fcdb-58ed-b956-70ffd9f8eb08","name":"M.203.S01 Синий дымчатый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий дымчатый M.203.S01.jpg","sha256":"b04e22353572d30744abc3564cd5d8267fc7fbbb4427941637cc8a6182a28d21","expected_size_bytes":591620},"76457d99-33f1-55b8-8a71-70b909c69877":{"article":"LNEDS22M.204.S01","material_id":"1ed65693-cc07-536d-adff-85e7c2861365","name":"M.204.S01 Синий пыльный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий пыльный M.204.S01.jpg","sha256":"91678cd88c19ba8056713fb8895650ef398c29e0e93a2a85c3082133954a9f8e","expected_size_bytes":24662},"918cd26e-a901-53f0-a4be-68e6a00993ef":{"article":"LNEDS22M.205.S01","material_id":"82bbef8b-8b7a-5ee3-9a0e-2aa81a41a1c3","name":"M.205.S01 Синий кобальтовый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий кобальтовый M.205.S01.jpg","sha256":"3a975bffc17a67b877e057f6e0e511d291009901aaf56807ebe593bba63eb5da","expected_size_bytes":7632},"51c2d39c-3177-5aa1-9bc9-d7bbbdede6b8":{"article":"LNEDS22M.206.S01","material_id":"c737297a-518e-5dcc-ae5c-cdbc23d6b113","name":"M.206.S01 Синий смоговый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий смоговый M.206.S01.jpg","sha256":"b63809d789fa0247fd1ee6c2b89a3ba40fcf2ab335a1c04cec786eeadd895f11","expected_size_bytes":33310},"485b12c7-0b8f-5c93-ae73-2b85e7ca1d72":{"article":"LNEDS22M.326.S01","material_id":"8dedf984-999a-57e8-b88d-2a588b50c27d","name":"M.326.S01 Бежевый кашемировый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый кашемировый M.326.S01.jpg","sha256":"e837af9fc6a670035dd1aacb0f129dcdfb303cb0fd6bb158b0d987ba13b611a1","expected_size_bytes":163437},"9f3a23d7-4195-59bd-a898-73ace8a003d8":{"article":"LNEDS22M.326.T01","material_id":"99efa5e8-1efc-5536-b6c8-aca6313c3941","name":"M.326.T01 Бежевый кашемировый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.326.T01.jpg","sha256":"e837af9fc6a670035dd1aacb0f129dcdfb303cb0fd6bb158b0d987ba13b611a1","expected_size_bytes":163437},"017ca7d5-70e8-59f6-ad0c-264d391537ab":{"article":"LNEDS22M.327.S01","material_id":"1137db67-a0de-5ad1-9820-edca65f51be0","name":"M.327.S01 Бежевый грозовой","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый грозовой M.327.S01.jpg","sha256":"bde5947dd50f90e215257e2c86be4a03635c9bf2d7631cf9819dcbb7be253d9f","expected_size_bytes":163438},"fc128a48-1f2c-5ffd-937e-e9a0d5f8221e":{"article":"LNEDS22M.328.S01","material_id":"39bcbd7a-812f-5984-b56c-293508ff376a","name":"M.328.S01 Бежевый льняной","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый льняной M.328.S01.jpg","sha256":"dad96c6f13e73173d226d76e11a6f9cc849923fe0908eb75bb1c3fac49e99885","expected_size_bytes":163437},"c842578d-2f87-545a-9929-c43d203ec8ea":{"article":"LNEDS22M.329.S01","material_id":"ac1d91d8-a896-570c-80e3-4d98bc18f5fa","name":"M.329.S01 Бежевый зерно какао","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый зерно какао M.329.S01.jpg","sha256":"f6a4a5d3ac1d1016063ac3c4a4aca61b46f9e3936dfbefcd5f4212631e0233e9","expected_size_bytes":163437},"6b2cf2d0-e740-59c5-88bb-e194fc0030c0":{"article":"LNEDS22M.330.S01","material_id":"36ff768a-74df-52c5-99ff-148fd071e74f","name":"M.330.S01 Бежевый дымчатый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый дымчатый M.330.S01.jpg","sha256":"4bb02df8ac24f8a9cfeaab69b4aa808e3d4eff23750ceb45d49c7e033ff85ce8","expected_size_bytes":163437},"b1758ab2-cc96-5c8d-b48e-6f8ecf13d79e":{"article":"LNEDS22M.334.S03","material_id":"b78722c6-272d-5795-ad71-5b446caa5f84","name":"M.334.S03 Бежевый песчаный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый песчаный M.334.S03.jpg","sha256":"4672d21c197bd7e48b4dc9beb34ed1582f9d97c7a96c34939ff39f991898ae1f","expected_size_bytes":9533},"fb5adbd7-1659-5ba5-9ef8-ece025e8faae":{"article":"LNEDS22M.335.S01","material_id":"66e4fd39-bd0e-5fd8-a923-b95fafbb9c7b","name":"M.335.S01 Желтый лимонный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Желтый лимонный M.335.S01.jpg","sha256":"37ec9cb7d9f6cc61d4859ef2382a5ac062c7ab16f28197283bfe4fa9134c664a","expected_size_bytes":33417},"6698e7b1-c165-583c-9366-9251d76e8f36":{"article":"LNEDS22M.338.S01","material_id":"4b0dade6-c2d9-5ae8-8e55-25d255d45d71","name":"M.338.S01 Бежевый кремовый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый кремовый M.338.S01.jpg","sha256":"20ff1d21d1d747891a9bf0e7a1a0bca4ff2d44ffbe6690524a0ae12ed4823816","expected_size_bytes":592696},"c8f10d1e-d471-56ad-be18-f34c8ccba366":{"article":"LNEDS22M.344.S01","material_id":"47155e1b-cb1d-5136-997a-4f8385ce00df","name":"M.344.S01 Желтый лаймовый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Желтый лаймовый M.344.S01.jpg","sha256":"136b35c3d772182470dccf8f7fbbf8b0d5eca99f27f74439f9b5c05ca8155675","expected_size_bytes":592966},"432aad25-8f6c-5c02-ae54-97710e0e487d":{"article":"LNEDS22M.418.S01","material_id":"ed4667b9-cda1-58f4-aa30-ec8139703451","name":"M.418.S01 Серый туманный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый туманный M.418.S01.jpg","sha256":"144e4cf288fddda1e122c482b497a92ab93f33c456f789d41a0f1a3c5a258cc1","expected_size_bytes":163436},"996f9874-d512-55bd-8800-6373ee2094f7":{"article":"LNEDS22M.419.S01","material_id":"795cabcd-0d0e-5e47-8d5e-47dc48ed8550","name":"M.419.S01 Серый галечный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый галечный M.419.S01.jpg","sha256":"c7213c47a9c540ee6182f9d04a738316626980156ef72ec1654cc523d8134791","expected_size_bytes":163436},"7dbfee13-da15-55a0-8a46-28ef41b9b331":{"article":"LNEDS22M.420.S01","material_id":"8ed67d38-7758-51fd-895b-b3e43c67028b","name":"M.420.S01 Серый гранитный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый гранитный M.420.S01.jpg","sha256":"87e05aac5259f003795129e3109086908d4520c5511a61fae549302c5f4d3a11","expected_size_bytes":163436},"76031204-fee5-5b21-8548-242d338e55b9":{"article":"LNEDS22M.421.S01","material_id":"64b2a7df-4fcf-5991-a81c-2abbf6df39e5","name":"M.421.S01 Серый доломитовый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый доломитовый M.421.S01.jpg","sha256":"266a88014153a8337d76bd91f7b34f1f4f1ef06bbaf5229d585a77c00eff8f0c","expected_size_bytes":163436},"b1960902-adff-536a-b0b8-90b4b7a6be92":{"article":"LNEDS22M.422.S01","material_id":"fd60f7b5-278d-5a95-8c5c-321a8c67a2a3","name":"M.422.S01 Серый сажевый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый сажевый M.422.S01.jpg","sha256":"dfa0fa1da8ea18a06c63e6baecfbd767d5cfab672acaf2bf07536d85ed0f488f","expected_size_bytes":163437},"14e8751e-58aa-5142-8410-a7d6617e7546":{"article":"LNEDS22M.423.S01","material_id":"8049eecc-3757-54e9-9788-d447b02f0f5a","name":"M.423.S01 Серый графитовый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый графитовый M.423.S01.jpg","sha256":"158232930e0a80819217c04b2590cd2b77d6979db3fec8dbd4823c87e101cde9","expected_size_bytes":163437},"da6de831-5393-5cac-88ea-c64037a0b365":{"article":"LNEDS22M.423.T01","material_id":"52d38e4f-7a45-5bee-b13f-de7bc07aa4da","name":"M.423.T01 Серый графитовый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый графитовый M.423.T01.jpg","sha256":"158232930e0a80819217c04b2590cd2b77d6979db3fec8dbd4823c87e101cde9","expected_size_bytes":163437},"a3485f39-abc5-5552-b511-1054fae0bd15":{"article":"LNEDS22M.424.S01","material_id":"59578cfd-fb70-5237-8f75-4c7a3c929d0f","name":"M.424.S01 Серый пепельный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый пепельный M.424.S01.jpg","sha256":"6941153e7ebbdf894cbaf7dbfdc8799aa6f6c9156cd9913cf4b27eef0ebcd264","expected_size_bytes":163437},"6b98e3f1-7d7f-5a72-9b5e-d8914f139118":{"article":"LNEDS22M.425.S01","material_id":"8315e0a9-d94a-5617-95fe-95c9d4989a4c","name":"M.425.S01 Серый пасмурный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый пасмурный M.425.S01.jpg","sha256":"93edc3c1209806d1a9546a5e4fceb7bc0b8755c746dcf5cee316baf75bce9660","expected_size_bytes":163436},"4e4dec9c-db54-5d6d-8321-3143b1b31e7d":{"article":"LNEDS22M.426.S01","material_id":"660b94bc-f895-5e39-9d24-d8ba57a63cb7","name":"M.426.S01 Серый сумеречный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый сумеречный M.426.S01.jpg","sha256":"fbbf49ccc45a832b1f00aceafabf2fa485135fe135c4deeb3b7b3f5327d89991","expected_size_bytes":163436},"b02b6fb0-69f2-524e-af53-8368d6e901b2":{"article":"LNEDS22M.427.S01","material_id":"0867bf51-e5c7-5baf-b40a-50254e14a1a6","name":"M.427.S01 Серый вулканический","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый вулканический песок M.427.S01.jpg","sha256":"710d9cbb4be881633aa65d2a573f0cbd636863fc3350ea0db91f0c8e08bd1375","expected_size_bytes":163436},"ee3d03ae-a3a4-53ac-8d6a-d364533840a1":{"article":"LNEDS22M.428.S01","material_id":"a84f28ce-0ca9-5543-a444-db52a64500e1","name":"M.428.S01 Серый древесный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый древесный M.428.S01.jpg","sha256":"0450529df1f922e27dec6406cf9d5eff58cea1f30ab83638887d882f20f740bb","expected_size_bytes":163436},"c4be319b-cd71-5e0c-8d6e-6d0d9e80b43e":{"article":"LNEDS22M.429.S01","material_id":"f58e579c-74b3-5746-8821-92900392a872","name":"M.429.S01 Серый кварцевый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый кварцевый M.429.S01.jpg","sha256":"99ecf973b2e32984efb026887516cfaa7ac0b1d64ddf9ed6921180331faf9661","expected_size_bytes":163437},"d04b712d-fcd3-5a49-86a5-dcde0f08c819":{"article":"LNEDS22M.430.S01","material_id":"27f2eb10-ff41-5e91-b6be-8df435ef7346","name":"M.430.S01 Бежевый галечный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый галечный M.430.S01.jpg","sha256":"52fe1a01325305792f78e7b70aad205f8631b83a3c727532c74041c80074f2c8","expected_size_bytes":163437},"cee5e817-dbfa-59b4-bbf4-db086b9cbff2":{"article":"LNEDS22M.431.S01","material_id":"b1ad263e-c07e-532c-8798-7df6ccbc92a7","name":"M.431.S01 Бежевый древесный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый древесный M.431.S01.jpg","sha256":"ebf364ddd198853b6920e1eb9fbcfdc3b8c36d0a9d5d78c0940388925ec9cc9f","expected_size_bytes":163437},"10fb00c3-1b15-5378-9972-d92c6c22f6f5":{"article":"LNEDS22M.435.S01","material_id":"6c7b3f5b-47d0-52d8-b753-e99df6a936fd","name":"М.435.S01 Серый бетонный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый бетонный М.435.S01.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"c74fc0e0-1c73-5674-9272-9a12a514166b":{"article":"LNEDS22M.435.S03","material_id":"2117e688-3560-5521-993b-87bd75708b4a","name":"М.435.S03 Серый бетонный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\М.435.S03.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"14c767fb-f37c-547b-bcfc-5824b1597053":{"article":"LNEDS22M.435.W01","material_id":"d8d2ced4-5129-5acb-bd05-0b290c1be82d","name":"М.435.W01 Серый бетонный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый бетонный М.435.W01.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"40fed053-0e8a-531a-ae97-afd1cf9b5bbc":{"article":"LNEDS22M.518.S01","material_id":"219f40be-2aac-5cb1-9e62-412d48bd2540","name":"M.518.S01 Коричневый мускатный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Коричневый мускатный M.518.S01.jpg","sha256":"d3c2e8b1b730d53a2f90371cca3df93ddd8a806bcbd42b2c240dca345b4d4b77","expected_size_bytes":163437},"d0f498a3-a2af-5e54-b533-7a31116ac20d":{"article":"LNEDS22M.600.S01","material_id":"7cc6fe74-a39f-5956-9cea-e65ef4ebe6bf","name":"M.600.S01 Серый  мостовой","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый мостовой M.600.S01.jpg","sha256":"78f3e538bac05b9e62766c7379d1d50a795c9eca1d14389823b5c3ce19f9a6d1","expected_size_bytes":163436},"93380a6e-043e-58cd-a610-3ae772a64136":{"article":"LNEDS22M.601.S01","material_id":"bff8d9a0-a896-5044-83eb-1f8f817e6bdd","name":"M.601.S01 Зеленый чайный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый чайный M.601.S01.jpg","sha256":"054d709663b3ecbdb1f38a1a91801c4f15387db8150f3f424008a173989c4f41","expected_size_bytes":163438},"fff71bfd-459c-58df-aa50-77d28159b816":{"article":"LNEDS22M.602.S01","material_id":"2524480e-a474-55b4-8572-520f25a95ade","name":"M.602.S01 Зеленый буковый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый буковый M.602.S01.jpg","sha256":"fcb5c816a24f34e5535f6f51953f5f46b7f16ce89a6f963c66f4f04f34be3d62","expected_size_bytes":163437},"c749d349-87e7-5a33-b276-68eb22a04fcc":{"article":"LNEDS22M.603.S01","material_id":"83097d22-d675-5464-912b-b1d82e266a42","name":"M.603.S01 Зеленый тростниковый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый тростниковый M.603.S01.jpg","sha256":"31383464de63c44fbc6a02e2d3f03f9c7f9149460d6410d307f2d68b7c00a159","expected_size_bytes":163437},"797b71d5-7de9-5255-8f9e-91c21932b0d5":{"article":"LNEDS22M.604.S01","material_id":"a9ea89a8-0d15-5185-9830-02cf901d6c19","name":"M.604.S01 Зеленый еловый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый еловый M.604.S01.jpg","sha256":"27d6a69b432950b7424a9d79d0d00bef2474abde946ba82afc263b27342e5b75","expected_size_bytes":163437},"55296f77-2594-58cf-bc7d-23d0a3f44e95":{"article":"LNEDS22M.605.S01","material_id":"a0651c4f-8d8b-54cf-a3db-0476463ae34c","name":"M.605.S01 Зеленый мятный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый мятный M.605.S01.jpg","sha256":"d554f884acdc8b5110bb7462894070ef21d98b52ccfbadb702072ce7e0df576e","expected_size_bytes":9531},"45e7e20b-221e-5f70-b290-f1d9da13de42":{"article":"LNEDS22M.606.S01","material_id":"1e676afc-5dc9-5b6f-8b14-d7e0e003c400","name":"M.606.S01 Зеленый ментоловый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый ментоловый M.606.S01.jpg","sha256":"953e7be9a84b283fd2d28e56082ecb90014a5e1f0e30e851ec55019411db2fe8","expected_size_bytes":16054},"a98f5dd3-b7aa-5721-b9e4-77436b4020bf":{"article":"LNEDS22M.607.S01","material_id":"cc9729cb-0697-5acb-b2b4-4c0a8151857f","name":"M.607.S01 Зеленый ивовый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый ивовый M.607.S01.jpg","sha256":"dca2ad079f88f83d53109b09359e466b34814b9d2c0587d8f87d852c9da029f4","expected_size_bytes":9533},"cb5c1660-e529-5075-8fe0-2a3bedd12ded":{"article":"LNEDS22M.608.S01","material_id":"f80dce35-216a-583d-a22b-2d8ee29bfcea","name":"M.608.S01 Голубой морской","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Голубой морской M.608.S01.jpg","sha256":"a56b1d80e9e482f40b7265f7ca48424d6337dad213dfdef631784d51796a6bc6","expected_size_bytes":634},"10b60f9d-8959-537d-9762-efd29c0630ed":{"article":"LNEDS22M.700.S01","material_id":"4d0b6151-d24e-5aef-9750-814e2872a687","name":"M.700.S01 Розовый телесный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый телесный M.700.S01.jpg","sha256":"0880b22791c1c4573890fe10f3469e186f1756cd74f6684e5e0217aa2f0cc588","expected_size_bytes":592739},"e18ad039-40b5-5701-8252-efd1f9acafee":{"article":"LNEDS22M.701.S01","material_id":"0aee81f0-fde6-5a00-8fbf-dd916ffb4589","name":"M.701.S01 Розовый светозарный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый светозарный M.701.S01.jpg","sha256":"d32284084bbc89753c0aa7ddca60bad038dced2b8c7ed7eb08c5082040598871","expected_size_bytes":7632},"c1c5d26b-75db-508b-a3af-8321caf6e6ec":{"article":"LNEDS22M.702.S01","material_id":"f19815bc-eff6-529c-848d-d52bed6a3bb6","name":"M.702.S01 Оранжевый цитрусовый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый цитрусовый M.702.S01.jpg","sha256":"40f64b83315ad4499a2c8b426bc9cea0cc132b662fb914ac5d9fc7c2645db77f","expected_size_bytes":593155},"2cadf1ab-169d-5a81-802d-d70a790c9c06":{"article":"LNEDS22M.703.S01","material_id":"1a246732-c184-5d3e-a98b-c79a2dc97a14","name":"M.703.S01 Оранжевый коралловый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый коралловый M.703.S01.jpg","sha256":"dce7811b3db14bae3af5a6944c63fb79973a796d155e4d9e18bc5186ea112c2d","expected_size_bytes":593004},"9eeccf2c-591f-5371-aaec-498f422249d1":{"article":"LNEDS22M.704.S01","material_id":"9a536dc4-60a1-538b-bc2f-8d35ce197891","name":"M.704.S01 Оранжевый огненный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый огненный M.704.S01.jpg","sha256":"7b2fdf7b17c0457412ff46036e6c16d8570c6f76b33a26ddb46494f0764db512","expected_size_bytes":593128},"2da88a3a-c7b1-5c6c-b6fc-f872970b52bb":{"article":"LNEDS22M.705.S01","material_id":"402634fd-aa4e-5c4e-9317-23850bc49688","name":"M.705.S01 Розовый маревый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый маревый M.705.S01.jpg","sha256":"b8de1c4c6f0a8348fad38e034324e8567504ddb6a3926d5dc46d4005e7ee9142","expected_size_bytes":269580},"0d0d2b6a-0c00-53a5-9896-98537ff21ee0":{"article":"LNEDS22M.706.S01","material_id":"762f3e33-9fb7-5321-b36c-562a1d95b751","name":"M.706.S01 Фиолетовый зимний","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Фиолетовый зимний M.706.S01.jpg","sha256":"56bfe96fe5fd971fa796c6fa9274e1f4f3417aa4d50e872f9badab3261b2775b","expected_size_bytes":12875},"67adf416-3934-52df-a02d-d238b1e959db":{"article":"LNEDS22M.707.S01","material_id":"0aaf4ecf-47c9-53b1-a1fc-35c52d69035f","name":"M.707.S01 Терракотовый ореховый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Терракотовый ореховый M.707.S01.jpg","sha256":"f33c9bc8bb843c63d1cf857e676858d1a7ef7e3bf333ad9d4b089fcb2bcd8d2a","expected_size_bytes":282779},"93c73957-1943-5160-934c-ff9d75fcbc54":{"article":"LNEDS22M.708.S01","material_id":"c5505a51-0284-55bc-b0a8-ee15dc41502c","name":"M.708.S01 Каштановый чайный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Каштановый чайный M.708.S01.jpg","sha256":"1915c12adb1afccb50274818eb7e27b0039a4e20dbcc107192267906b08210a0","expected_size_bytes":662},"bf57204e-8b1c-550d-81e0-98ddb773310f":{"article":"LNEDS22M.709.S01","material_id":"e3688003-ec55-5bbc-8a0d-3a546b124fb9","name":"M.709.S01 Розовый древесный","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый древесный M.709.S01.jpg","sha256":"03bf4c1037335e55f8fe2468250ac1402c0799d0637669b2f6fb22e4657af8f4","expected_size_bytes":594},"d32835ac-6239-5261-bbbd-fe5891cdc6de":{"article":"LNEDS22M.900.S01","material_id":"9e02bfbc-97e0-5281-a833-669e27d37057","name":"M.900.S01 Черный шунгитовый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Черный шунгитовый M.900.S01.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"2a1145c4-a1c1-54eb-82d0-e6200f9df76e":{"article":"LNEDS22M.900.S03","material_id":"511126ee-c432-5a36-b5bb-575f77f36e6e","name":"M.900.S03 Черный шунгитовый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.900.S03.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"40c49bb1-704a-5169-bb91-503a5f958b6c":{"article":"LNEDS22M.900.W01","material_id":"4eb5beb1-f747-5519-9fa4-d3ebd586ff3d","name":"M.900.W01 Черный шунгитовый","thickness":22,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Черный шунгитовый M.900.W01.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"77d2d65b-097a-5f30-94fb-0b253586f1fc":{"article":"LNEDS25D.300.W01","material_id":"ab72a794-73fb-52b2-8faa-77835b71003a","name":"D.300.W01 Орех Ставропольский ванильный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.300.W01.jpg","sha256":"314d1ac51c7e7f54af768209eba18ce933a7692e02fda6b494919daa14b49faf"},"b65ad6fa-6e75-58dc-857c-aab9b1b46104":{"article":"LNEDS25D.301.W04","material_id":"277d8371-72b3-5f8b-8b4e-3f09ad97a4f3","name":"D.301.W04 Дуб Уральский ячменный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.301.W04.jpg","sha256":"b4364c9b4e8b6ab4a4dc7f31d43317bbf9cfc784584079942f9b060d504bb9ee"},"79f5b2f1-44b3-518f-bd35-ff84e0f89d1c":{"article":"LNEDS25D.302.W04","material_id":"52f95c05-ccfd-5670-b9c5-826f4f0ac12c","name":"D.302.W04 Дуб Уральский какао","thickness":25,"length":2800,"width":2070,"relative_path":"D.302 W04.png","sha256":"5b0b13fecb9953a02a83adc3d6af9e12229f8c6df3bccb2c3a0b364a13aff39b"},"979558b3-eba5-52f4-ad39-7852b46f2272":{"article":"LNEDS25D.303.W04","material_id":"389942c6-4815-573d-9ebe-a1c5d5241eb1","name":"D.303.W04 Дуб Астраханский белёный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.303.W04.jpg","sha256":"ff0acf3559d90d87f4849dab843aabedb6d4fe091c715248a179bafed52558ce"},"ed99189c-a556-5a8b-b78c-5e42d52fa4ac":{"article":"LNEDS25D.304.W04","material_id":"7d994035-ef5c-5e08-b511-eda245fc4467","name":"D.304.W04 Дуб Астраханский ржаной","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.304.W04.jpg","sha256":"0e818c01c7c99702d14ca2c508ec27751eeb050335840b80f403053e16403c53"},"8aa8a106-2aa9-5132-86de-d1c1c00de619":{"article":"LNEDS25D.305.W01","material_id":"b4abf0af-5a1b-55d8-abf4-57bdffb7b133","name":"D.305.W01 Ясень Тверской льняной","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.305.W01.jpg","sha256":"a186ce6878bff9416f42f3122127717557ff38d7cbb36341643d78ca7ded44c1"},"7d5c18e1-7944-55fe-a75f-3f2abf1138bd":{"article":"LNEDS25D.306.W01","material_id":"25cb8cc0-a119-5380-9b4e-e55f7a891826","name":"D.306.W01 Ясень Тверской ржаной","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.306.W01.jpg","sha256":"5f596a043b33982bf13a5555c0ce6b4d54f7926b4192bdb2de6cd0744d8aeef2"},"32e004e4-1bfe-5497-acf2-dd72dfcad176":{"article":"LNEDS25D.307.W01","material_id":"96cdf451-2b99-5557-848f-974b017da605","name":"D.307.W01 Орех Ставропольский дымчатый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.307.W01.jpg","sha256":"fd9374220abb0b3072693ecb7203e038dc5dbd619a656a99d3e09c50480e802b"},"575eed18-8540-5d20-9aa9-acc1757b4641":{"article":"LNEDS25D.308.W04","material_id":"2483bdae-a487-5d9b-8d56-96fe3fb9f8e8","name":"D.308.W04 Дуб Ладожский ржаной","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.308.W04.jpg","sha256":"4667d275479892b205dd7a64dd872804fd4e28daed731f1185667d4f46f1b120"},"1aeba926-5714-5601-a4bc-3be22dce1a3e":{"article":"LNEDS25D.309.S01","material_id":"f9419a51-7942-5f26-92c3-a0dcfb5a2cc5","name":"D.309.S01 Дуб Елецкий гречишный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.309.S01.jpg","sha256":"2e582bfe607c1ed0255cc89b46435d8441f130dd05239059b6da386140aa5b6f"},"c0870e4a-c225-5e2d-b115-0b2d81da9ab9":{"article":"LNEDS25D.310.S01","material_id":"19ecddf1-58c6-5d47-a3af-f3be6feb3c15","name":"D.310.S01 Бук Калининградский гречишный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.310.S01.jpg","sha256":"09626aeb8d8e69cf6c332e89005d9d753312e961028541abbb0dcc5080f5fc4f"},"f3593742-364b-55ab-be90-a11f9d4b87f7":{"article":"LNEDS25D.311.W01","material_id":"97b811a0-33a1-5ae7-8fd7-03917d3c0cd8","name":"D.311.W01 Вяз Ирбитский дымчатый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.311.W01.jpg","sha256":"e984c6cf8407ab390a191932b639a618d404e2042b32b8fce5838c86ea598221"},"6a7bf31b-807d-588b-bf66-9c536a6f9bb1":{"article":"LNEDS25D.312.W01","material_id":"fa853226-caa4-5d96-9490-7c1a1b11011a","name":"D.312.W01 Лиственница Байкальская пшеничная","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.312.W01.jpg","sha256":"6119c6744f1d997e9e9ba953ba92291d1a2fb55561ab994220d890a6f4b5f5ea"},"ca45f514-6f4d-5969-a9b8-1a45cf7b510b":{"article":"LNEDS25D.313.S01","material_id":"efb3f798-9e7d-5960-965e-9055d96f5324","name":"D.313.S01 Каштан Черноморский мокко","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.313.S01.jpg","sha256":"af8e7ca03f51629a8b817db0390f5e0759f115d586663e3d1bd08a242fff0d48"},"a6b2b6e1-92fa-5216-9d83-9ce53b1ab877":{"article":"LNEDS25D.314.W01","material_id":"9d785db9-2fc7-5245-8b10-583a1b32a2c8","name":"D.314.W01 Каштан Адыгейский пшеничный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.314.W01.jpg","sha256":"c8af38337ccb5e5287b654dcde0b59dfb6ca782e3641ef3fcd69db8e103bf86c"},"b5c1a558-9b7e-5af9-9403-00527c07555d":{"article":"LNEDS25D.315.S01","material_id":"19ec2aae-8677-5fd6-bc8b-d5f11b607700","name":"D.315.S01 Каштан Краснодарский гречишный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.315.S01.jpg","sha256":"a557847b1ccccf6b1c56dd75d5a88dd34aa6a4116d67d0eba76f5a14e7e52101"},"fbab4394-5cfc-533e-bdfd-35bf91fe747d":{"article":"LNEDS25D.316.W01","material_id":"05700f88-e904-54cc-b4e4-4ba2083eb1ea","name":"D.316.W01 Дуб Владикавказский пшеничный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.316.W01.jpg","sha256":"4a8464b23858c9ba866c9615cd2d6f6f93a071cffdf201f013033c9697789121"},"3dc1e818-ce0e-5046-be9f-0a4c6cf68fd8":{"article":"LNEDS25D.317.S01","material_id":"da7b2088-5761-511f-a520-d0ce2a741e81","name":"D.317.S01 Дуб Елецкий пшеничный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.317.S01.jpg","sha256":"db62b44ec2c612332939196df88b4014959bc0d59fb4e928fee327c53e87b20e"},"4d0ede95-ec2e-5b35-9023-80ad87827d8e":{"article":"LNEDS25D.318.S01","material_id":"76058631-6b96-5c5a-bd22-d975de36902c","name":"D.318.S01 Дуб Печорский ячменный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.318.S01.jpg","sha256":"c8aa4da429e05070468527b47a2831a534a1718554bdf7a46d5b5a2e8f106efe"},"8bd2ba5c-d099-5b3c-a6bf-b5c4e2b6adf9":{"article":"LNEDS25D.321.S01","material_id":"2e99c6c7-5e18-5c55-90e7-4b9ece4d07b5","name":"D.321.S01 Бук  Калининградский мокко","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.321.S01.jpg","sha256":"e784ae0f15d3c58e2b9d758ae0501b36311a883448a8497e76753ffba6a2a5d7"},"095aa771-07da-5d7b-83ee-eb44a164d1ed":{"article":"LNEDS25D.332.W01","material_id":"179542db-3972-5074-93fd-dedc19952c99","name":"D.332.W01 Сосна Выборгская глиняная","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.332.W01.jpg","sha256":"e84a5a6374b401fd6bd041327d13f108bea4e79e7168f76b12c631e3244ece56"},"c9dfa8d0-0418-5ad5-9e1b-1dad8914d475":{"article":"LNEDS25D.333.S01","material_id":"eb0e908f-d47e-556a-8746-1fa1757dd0dc","name":"D.333.S01 Яблоня Кубанская снежная","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.333.S01.jpg","sha256":"fc9d478b251ece1b4ecb4f40e94d833d35474846f9c9bb838e361fc22d307c5b"},"b08cf799-5781-56e1-a4df-8be44c1a8584":{"article":"LNEDS25D.339.F02","material_id":"1f343e21-3878-5a1a-a29d-9f750d6b63e9","name":"D.339.F02 Сосна Мурманская снежная","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.339.F02.jpg","sha256":"b525524ddb435cdd22291662494b173d6dff352db78d19c49ba837cb2d7da951"},"df3bc15a-b61b-5255-baea-e4eba5b03a12":{"article":"LNEDS25D.340.S01","material_id":"dc709c96-3bbc-51fe-813c-4e37736d0554","name":"D.340.S01 Магнолия Курильская ванильная","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.340.S01.jpg","sha256":"7ca240d76cf1bf0c5209fd01a6341f76f0f89cb4452b9299a3e586a6a3a5deb2"},"cc464b6e-bdbb-5e0d-a09f-9b50874037cc":{"article":"LNEDS25D.341.W01","material_id":"8785cea2-af0d-594d-b173-1eae111fe5ec","name":"D.341.W01 Дуб Коломенский молочный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.341.W01.jpg","sha256":"128d1059f337ab081f315de8528d5600ac6094d0b80ec0ae09cf14034ea0c7b4"},"7a15f7d1-51c1-5ac6-ac98-8811fb907153":{"article":"LNEDS25D.343.W04","material_id":"bbbe47bf-130a-5012-b45d-7ca2188f908d","name":"D.343.W04 Дуб Суздальский молочный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.343.W04.jpg","sha256":"2337da575abb18896fe496d959d8df135f2707e26c3eb040e7003f1371f7112c"},"bb07fce8-a3d1-5b7d-b22c-d6d17bb52ac7":{"article":"LNEDS25D.348.W04","material_id":"87104b95-b669-567b-8691-c182bf8a4696","name":"D.348.W04 Дуб Никольский белёный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.348.W04.jpg","sha256":"2c66e51aa1c3259fd809d7f6b83fecfe3e2a399ab1bebb6b0be70b66d6f6ac69"},"a5503aed-32f8-5582-9dc2-1688faa7a9ba":{"article":"LNEDS25D.349.W01","material_id":"7c27bc1e-83b8-57b3-b7d0-554d54bba57d","name":"D.349.W01 Тик Белогорский дымчатый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.349.W01.jpg","sha256":"a7e8b78039a650ac0c7c6bec5c120bb0a27ae1a346607dbd00d91641239ba1c6"},"31ef976e-3f54-588e-95e4-442627278d69":{"article":"LNEDS25D.401.F02","material_id":"b3b53590-cf75-508b-a893-30d28958d8d6","name":"D.401.F02 Орех Ростовский платиновый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.401.F02.jpg","sha256":"4baf2857d30ba4a432be8e9f529160ae0003c550159534d9dab301be75e60b05"},"a5616a6d-eb79-56d0-8375-df9736692c35":{"article":"LNEDS25D.402.W01","material_id":"c3ebe330-dcef-595c-a0d7-b5561c6defec","name":"D.402.W01 Кедр Енисейский дымчатый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.402.W01.jpg","sha256":"f6c7475adbf10dd21ab45df8adb20360bf2a8f6e97f4e635a331d49c0933bd23"},"ee0794b2-a7a9-58a7-a23a-dd026574b9fb":{"article":"LNEDS25D.403.S01","material_id":"2c87ba38-750e-562c-9b8c-6aa91847e5fa","name":"D.403.S01 Дуб Елецкий дымчатый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.403.S01.jpg","sha256":"ea00bdfc02095f2f3f79e58d0d548af024bc737141ad24ce688d75b514fb28a8"},"fab07b88-b06a-528c-ae88-e9ccffb8d770":{"article":"LNEDS25D.408.W04","material_id":"2dfb95d0-6c6e-57b1-9bbe-b1e98b9e8d51","name":"D.408.W04 Дуб Муромский какао","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.408.W04.jpg","sha256":"95fcfbd2e19f52e97f1450f3ccb4a5332a9a02397f47abb42bb43969e7f8a2fd"},"a1e5f3af-44dd-55f1-a68b-61db0b0bd39e":{"article":"LNEDS25D.409.W04","material_id":"93e94517-896b-5923-ac84-3d609da9ea5a","name":"D.409.W04 Дуб Подмосковный снежный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.409.W04.jpg","sha256":"073d9facc1dc876909e60faa42c11b7ea7ae85812df783a0db4e579687c4baf5"},"a133d6c3-6c1b-51b7-ab75-042be342c892":{"article":"LNEDS25D.433.W01","material_id":"9e2adf3a-7ada-5ded-b803-ed360d98755d","name":"D.433.W01 Сосна Выборгская ванильная","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.433.W01.jpg","sha256":"ee3e7b1e818e8686504e457fef4dc82b1c02198be6a8dfd5dd13a97442939fc2"},"27f28a41-4f9f-5736-b26a-0f1713196293":{"article":"LNEDS25D.500.S01","material_id":"9a966885-f999-5891-bfd4-a8fa28e26f85","name":"D.500.S01 Орех Ростовский гречишный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.500.S01.jpg","sha256":"7ae3d9610ebf9cf3a14e088e967c05957b9a6026a3b1ff3a936533d25703b18e"},"0a7e4cbc-870e-500d-a9bc-6bab82489b4c":{"article":"LNEDS25D.501.F02","material_id":"397928ae-70dc-5e24-8a92-aee6d8ec0756","name":"D.501.F02 Дуб Волгоградский лакричный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.501.F02.jpg","sha256":"22c0badddbd40946ec16f3d82707f2ca60274eb8e39fd17fa69abe6daa12add9"},"212b440b-3c7d-5ba3-ae7c-1e86026daf58":{"article":"LNEDS25D.502.W01","material_id":"6a71873c-cf3a-5887-978d-21d8e466f6d6","name":"D.502.W01 Ясень Тверской лакричный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.502.W01.jpg","sha256":"769e549284b8436694f0ac0fca3683163e559c50d3b062d92829c55930301156"},"cb8e0a25-bd45-5163-af62-ac1514091cc1":{"article":"LNEDS25D.503.F02","material_id":"6e4a1777-0170-5689-b010-a27063f82da8","name":"D.503.F02 Ель Дагестанская шоколадная","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.503.F02.jpg","sha256":"6c07e6e6070ee3a440091c3c021039c381b38831032cb1b94842374b47d6db84"},"a771c61e-1729-5b9b-bb10-9cc1ac0fc214":{"article":"LNEDS25D.504.S01","material_id":"b0c52f91-0d57-5ad2-9979-5601c2e0e044","name":"D.504.S01 Каштан Черноморский шоколадный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.504.S01.jpg","sha256":"59f293d667cb96b1161caf03efa39bdd2d78c68944b9b75c2a6c31cd07981746"},"42e52114-df60-5d69-aa6b-2d1278b9ca0b":{"article":"LNEDS25D.505.W01","material_id":"b273d9ff-f9ca-5d18-a585-d8f9cbac21f7","name":"D.505.W01 Каштан Поволжский шоколадный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.505.W01.jpg","sha256":"daea603612b6dcc3eab4be12396a97fb50ae2f88a274018e60c24e1fda9e4a3a"},"79d713cb-da50-5e36-a18e-580e406fd80b":{"article":"LNEDS25D.506.W04","material_id":"3e746970-dc84-56a4-992d-3281b930d181","name":"D.506.W04 Дуб Старооскольский гречишный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.506.W04.jpg","sha256":"29ca04f53a5ecb55c6300b4a09797afdc7a6d3189a3840e0e8388ab2d475ad9b"},"4b1cec2c-ebeb-5443-ba94-e28a5d32bfec":{"article":"LNEDS25D.507.S01","material_id":"30160dad-6a4a-5970-b52d-2f22152add08","name":"D.507.S01 Орех Светлоградский какао","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.507.S01.jpg","sha256":"761e99ebade02a33b48cd4d523b888c64eac9538c9d7d79feb066129ce0d974e"},"045d76c8-0a45-5f65-a696-879636bed85c":{"article":"LNEDS25D.512.W04","material_id":"8e3a1061-e7c2-5a13-add1-75c320397f3d","name":"D.512.W04 Дуб Казанский глиняный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.512.W04.jpg","sha256":"1ca0867a54b60bf30bd8f6e0f52d1fd5f907ebe5c283419829c27b3eb535ff23"},"ac800783-2ff4-5558-9b47-2f05d6f90497":{"article":"LNEDS25D.513.S01","material_id":"b1944ad1-7211-57bb-b7ce-c978e0bf0ac2","name":"D.513.S01 Дуб Печорский кофейный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.513.S01.jpg","sha256":"9c5db62216e12a87fb5f40af9f1ec7fde35f6762ddc1f7ed8a96754361dfa2a2"},"001a8734-23a6-5003-9541-941b94a9b474":{"article":"LNEDS25D.514.W04","material_id":"ea2b57e7-b589-5161-a3c8-be478d62f01c","name":"D.514.W04 Дуб Владимирский ржаной","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.514.W04.jpg","sha256":"9b07d6fc520008b09c993f1ac4d1101da81f02ed68b616a9092f19f71de3bbda"},"e577db2f-bac9-5e8e-9902-22d794bde6e7":{"article":"LNEDS25D.516.W04","material_id":"935ff8c5-d3a0-5a4d-84a9-80201ac3e80e","name":"D.516.W04 Дуб Савинский шоколадный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.516.W04.jpg","sha256":"a47fcdd88a2398555abc3031a295b418777b5419dc89e59dd956a7b932b71dc0"},"0df04feb-dab9-5842-bd00-b79eb82ab01d":{"article":"LNEDS25D.517.W04","material_id":"f69ed730-3db5-5652-bf0d-3f1f6092a277","name":"D.517.W04 Дуб Муромский глиняный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.517.W04.jpg","sha256":"6813fb0ad8ec3a1f0ea0238adb19334fefa9cae8b4d75e53eee3fe9d380c2edd"},"7aaef8c2-69d8-5ee7-81bd-92afd1f792b1":{"article":"LNEDS25D.519.S01","material_id":"592322fc-8751-5f1c-9147-6fa80d286845","name":"D.519.S01 Орех Ростовский глиняный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.519.S01.jpg","sha256":"824b3103b5f73e57016802d4f4889e373ba707601deacf01859d94cd71c8b2c0"},"0636146e-c4ed-518f-8906-8321d3e647bb":{"article":"LNEDS25D.520.W04","material_id":"970269c0-e305-5ba5-9b81-b472db8e4a8f","name":"D.520.W04 Дуб Уральский гречишный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.520.W04.jpg","sha256":"e9745e62ae18bd7147751bb1c9e3f51f25f4dba222de277de6b51f77fa4c6fb5"},"6e121722-b086-5780-b844-d3953c9c7f91":{"article":"LNEDS25D.522.W04","material_id":"71963682-c338-5713-87e6-5b77c7d69dc4","name":"D.522.W04 Дуб Орский никелевый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.522.W04.jpg","sha256":"bab282d5dd096e08bc5d99c6eb83ee3a63b70c86f7b4933480669afc8ea0667a"},"59bc520e-ba19-5cc0-a184-2b9bacd34f1c":{"article":"LNEDS25D.523.W01","material_id":"ab937cf8-20b6-560d-9ca6-b4155f2105b2","name":"D.523.W01 Каштан Поволжский глиняный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.523.W01.jpg","sha256":"bc34861289f097d8b61e7a1fe3c1ffe73a2e44c0fba96f05cba6578a25a5cbfa"},"aa48f08a-3a60-55c9-a50c-1df437a55a90":{"article":"LNEDS25D.524.S01","material_id":"71bda638-8598-57c5-a75b-d4ed95c78b49","name":"D.524.S01 Орех Ставропольский какао","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.524.S01.jpg","sha256":"2023e9d6dcef310eedb78eb60c3b7648806464624d256b07732a67404eb1b9ec"},"a7c84417-acd0-5b6c-bd77-b9492ad771d8":{"article":"LNEDS25F.323.T01","material_id":"f1c7a3fc-7c11-5a24-ae7c-d82979695205","name":"F.323.T01 Мережка Московская льняная","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.323.T01.jpg","sha256":"e732de9169ef2c519bfc834fd6d45beee82e93eba2122aa1ae5817d3c78231f3"},"94b3bd82-076b-5410-a34d-42b4b308169c":{"article":"LNEDS25F.324.T01","material_id":"89c8bff3-7fb2-5934-808a-54938e36d799","name":"F.324.T01 Лён Тверской молочный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.324.T01.jpg","sha256":"467b09397f1a975cdb92ed2cac88e2df8bc8bcea734d65688c4cae4a9ec5b6e2"},"a36c5a84-80cb-5aef-b5e9-7ccee2620ece":{"article":"LNEDS25F.336.M01","material_id":"d141431d-478a-5721-9893-6f07c253a756","name":"F.336.M01 Латунь Барнаульская сатинированная","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.336.M01.jpg","sha256":"a294ca151fb6b62bb218e8b452dd38bede2d112b8f26cab2679d8ba37f045e81"},"f37eddf1-1e62-55fb-b9a2-a311d68ca37e":{"article":"LNEDS25F.337.S02","material_id":"e57fee94-414a-53e2-81b5-0a070c579d6e","name":"F.337.S02 Монисто Марийское бронзовое","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.337.S02.jpg","sha256":"5893657ceb1df562d02baabb04398f145574cef7c9b75e09dd8b5e8cdf258bcd","expected_size_bytes":5754411},"29d13bcb-7c8f-5c32-a8d7-187ba0b3b94f":{"article":"LNEDS25F.345.F02","material_id":"0683e581-02dc-5003-b8ce-2e3653289737","name":"F.345.F02 Кварц Петрозаводский дымчатый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Кварц Петрозаводский дымчатый F.345.F02.jpg","sha256":"c78be591af15cf41b78cc72d1f4d8a5751ed3f2e90743f135f69714b1a1c35bd"},"8d568d11-ba35-5cb9-93b1-2bc2a31e8a4d":{"article":"LNEDS25F.346.M01","material_id":"3f95fd76-60b0-51c6-83d4-268a5ce9d6e8","name":"F.346.M01 Золото Амурское белое","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.346.M01.jpg","sha256":"3870f07350540dc921f9c435840a2e0364828e7a68da3e7fc41691ec71996e24"},"416431d6-1b8c-5983-8b13-7d1d41e8dd98":{"article":"LNEDS25F.347.M01","material_id":"661e6431-443a-5e25-ab7d-e2429285f8ff","name":"F.347.M01 Золото Амурское розовое","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.347.M01.jpg","sha256":"d35f4bb9ddc5ea1edcbd577af54976eccbd72df87f33e5e7604e6ac3bd28cdcb"},"e4397ab1-c1f3-50a8-a49b-a548472ad4d3":{"article":"LNEDS25F.400.M01","material_id":"34c46b62-58d3-596d-801b-b5afc81adca3","name":"F.400.M01 Серебро Чукотское черное","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.400.M01.jpg","sha256":"54d81582c8c29f75a02442b2316dd824bc03aaa9755a39ed240250e9cb25fdc8"},"73315e25-8074-5607-b94d-00d2912541d8":{"article":"LNEDS25F.404.T01","material_id":"43513b57-09c4-5c1f-b65c-0fa89244ef3a","name":"F.404.T01 Лён Тверской серый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.404.T01.jpg","sha256":"39325042e4482d249aa2329326184aaf6c079db52c127b55856e9192f9d7af51"},"648d4de9-7d65-50db-9b94-2c945f29eaeb":{"article":"LNEDS25F.405.M01","material_id":"07a4f253-1ffe-5e90-85b8-2754ea8e4bb9","name":"F.405.M01 Серебро Чукотское дымчатое","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.405.M01.jpg","sha256":"28b8a57db0bc6fb520cde0fd113f29aaeb77fd4601dcea76eaaf41dc428a7950"},"551a0fd9-9223-5b31-b5ce-4f1775889dd3":{"article":"LNEDS25F.406.F02","material_id":"61c8ac81-36d0-5782-b188-1b87cc4ab7fe","name":"F.406.F02 Бетон Норильский угольный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.406.F02.jpg","sha256":"b87afdfc989f076a2c70878427be991c8cab3ed6b63fbdf573b8c42dda53c0a8"},"7c264d21-805b-570d-8374-f5aa8d2dc920":{"article":"LNEDS25F.410.F02","material_id":"6b694946-113f-5b5f-aef3-3c9790831ba1","name":"F.410.F02 Известняк Ленинградский дымчатый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.410.F02.jpg","sha256":"4986dc4a258f30efc27d37c224a9bc01aae4e9a89df5fe128fd450501fa66f99"},"c04d0a98-1029-5e11-be9d-960ed5067288":{"article":"LNEDS25F.412.F02","material_id":"a52ceba9-c1be-5f06-8f7f-bb9fa8c14ce7","name":"F.412.F02 Алебастр Павловский серебристый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.412.F02.jpg","sha256":"3e0e6ecc1b8289d639dfe0abf46dff9ab0b1d5245caf7ea356ac9055e5895d25"},"21920998-5f2e-5013-8b58-56d1118e647d":{"article":"LNEDS25F.413.F01","material_id":"74aa7fb7-147a-5a30-886b-9b299840e6ec","name":"F.413.F01 Сплав Белгородский светлый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.413.F01.jpg","sha256":"01883091a612ed3055f6fee0d7c450ad8ee7125cab0c845eb176ad75ae52f687"},"d823db4d-ef51-5b27-9c32-e7668b6d9e9c":{"article":"LNEDS25F.414.F01","material_id":"3011f02d-55b8-531c-a288-effdf9e03473","name":"F.414.F01 Сплав Белгородский темный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.414.F01.jpg","sha256":"ed28afb044e8870376f744a5c64ddc75420ea7ddbd194e2816b45c46ede86cbe"},"dc0b7be8-c396-5f41-87a0-fc373250ee72":{"article":"LNEDS25F.416.F02","material_id":"d2a6b74e-39cf-5131-afeb-d3ee9f9c1ff1","name":"F.416.F02 Сланец Алтайский снежный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.416.F02.jpg","sha256":"a152e6af5fc0dd0249854c246f73ec979cbc10cfc87adea7c01be056a6190984"},"a9419d17-889a-5af9-bc58-559e9f8ee221":{"article":"LNEDS25F.417.F02","material_id":"1ce1650b-d60d-546b-a081-042e22fd247b","name":"F.417.F02 Сланец Алтайский смоляной","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.417.F02.jpg","sha256":"a8612acec731294fb5ada090955d5dd1bb4d11283db767d88f9d7f5d4c9861c7"},"716e3e83-e3dc-56a4-a412-3a7495064d8e":{"article":"LNEDS25F.434.F01","material_id":"af8f03ce-cb43-5c62-af1a-5f0d8d7778f5","name":"F.434.F01 Цемент Вятский туманный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.434.F01.jpg","sha256":"0aa23c9c59f6973dac5647b8da3153a8790101da800f5df2e8fff28845c1b036"},"061eb02d-37fd-52a2-a43c-b0627cf10075":{"article":"LNEDS25M.100.S01","material_id":"a8ac6a14-7da7-540a-8d59-45f52575fb8b","name":"M.100.S01 Белый воздушный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.100.S01.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"b500a6b9-ab1b-59b0-a4f3-53e48a2257ff":{"article":"LNEDS25M.100.S02","material_id":"ddb69a0e-f544-5476-a879-46220a628257","name":"M.100.S02 Белый воздушный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый воздушный M.100.S02.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"6dac39bb-be22-5618-b929-d19034fa3277":{"article":"LNEDS25M.100.S03","material_id":"6725c3d0-322f-5be9-8da4-be34aa5be214","name":"M.100.S03 Белый воздушный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый воздушный M.100.S03.jpg","sha256":"69dc206d0e467b88e77e4663158a9930821a1df2df0e7c3033715f7dbc6322f2","expected_size_bytes":163437},"03ae93a5-48a2-5087-88ab-d00bfb910994":{"article":"LNEDS25M.101.S01","material_id":"ae1c05c2-9ae7-5852-b381-eaedd468ff55","name":"M.101.S01 Белый снежный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.101.S01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"1882364d-22f1-53f1-b3bb-d94654982118":{"article":"LNEDS25M.101.S03","material_id":"4e5febdf-5533-53c2-b31c-0dcab042be3d","name":"M.101.S03 Белый снежный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.S03.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"06770431-a30c-53c4-b089-32dda6c3b32b":{"article":"LNEDS25M.101.T01","material_id":"981f89a3-f108-5550-bd51-13a66d630c99","name":"M.101.T01 Белый снежный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.T01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"a61cbd3e-604c-5703-997f-d954cf77d4a3":{"article":"LNEDS25M.101.W01","material_id":"6707c5e1-a782-5470-9784-578b36cfa563","name":"M.101.W01 Белый снежный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Белый снежный M.101.W01.jpg","sha256":"d50dcfbcc97d1a91cef8f6da5cde19ed3d34d11a741f221738354d964d4530fd","expected_size_bytes":163437},"35807269-988e-544a-aba3-74dc5e639d7d":{"article":"LNEDS25M.200.S01","material_id":"267010ca-ec02-536b-8780-f35d0771ec5d","name":"M.200.S01 Голубой пыльный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Голубой пыльный M.200.S01.jpg","sha256":"69a715fac0d9d0bda52ac212cfe5a8af5595e87efc815a92c94572d8e235fe57","expected_size_bytes":163437},"4cc6cd23-d583-539f-99ef-6a7888a5433c":{"article":"LNEDS25M.201.S01","material_id":"f7692e17-d9e6-5029-8380-e9c21dc5dee7","name":"M.201.S01 Синий скалистый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий скалистый M.201.S01.jpg","sha256":"75f101722a336cf876205e76b21dc5ebf3947a54c87ea3a27b759332d0f06378","expected_size_bytes":163437},"e174c3ad-210e-54b3-b9a9-f59c34257955":{"article":"LNEDS25M.202.S01","material_id":"5a508d3e-88d8-5e7d-a09a-53cd5511b9d5","name":"M.202.S01 Фиолетовый небесный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Фиолетовый небесный M.202.S01.jpg","sha256":"1244c7fe37334462d69670951a7714f99f9f5acf1c90594afc8c5a64a5bf2f0f","expected_size_bytes":269126},"ae5297c1-1f41-52e7-b87d-a432b5add154":{"article":"LNEDS25M.203.S01","material_id":"b4177689-dc3f-5fbb-9497-0d1396bc4fd3","name":"M.203.S01 Синий дымчатый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий дымчатый M.203.S01.jpg","sha256":"b04e22353572d30744abc3564cd5d8267fc7fbbb4427941637cc8a6182a28d21","expected_size_bytes":591620},"e21d77de-6b0c-547e-a0e7-b549dd79a2e8":{"article":"LNEDS25M.204.S01","material_id":"d06b2ea4-495b-56a6-9382-918302ada2d7","name":"M.204.S01 Синий пыльный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий пыльный M.204.S01.jpg","sha256":"91678cd88c19ba8056713fb8895650ef398c29e0e93a2a85c3082133954a9f8e","expected_size_bytes":24662},"8a476d83-cb49-5a8b-8a02-944e10bdfe9b":{"article":"LNEDS25M.205.S01","material_id":"3e24f962-6d0e-5b9f-b7a8-ec21619342e7","name":"M.205.S01 Синий кобальтовый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий кобальтовый M.205.S01.jpg","sha256":"3a975bffc17a67b877e057f6e0e511d291009901aaf56807ebe593bba63eb5da","expected_size_bytes":7632},"e63edcf8-1fac-5111-9519-aefabcc64584":{"article":"LNEDS25M.206.S01","material_id":"d88f4928-96b0-5350-a38a-dff690cf41c6","name":"M.206.S01 Синий смоговый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Синий смоговый M.206.S01.jpg","sha256":"b63809d789fa0247fd1ee6c2b89a3ba40fcf2ab335a1c04cec786eeadd895f11","expected_size_bytes":33310},"2cbb70c7-eb7e-59d7-bc6a-f4755222a8f5":{"article":"LNEDS25M.326.S01","material_id":"315ab819-5aef-5f63-9724-41edad7da1d4","name":"M.326.S01 Бежевый кашемировый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый кашемировый M.326.S01.jpg","sha256":"e837af9fc6a670035dd1aacb0f129dcdfb303cb0fd6bb158b0d987ba13b611a1","expected_size_bytes":163437},"748c4b6b-d2f1-5e40-b4a8-86d750b77257":{"article":"LNEDS25M.326.T01","material_id":"eca24e5f-c562-55fd-bab5-4fd1c920e5bb","name":"M.326.T01 Бежевый кашемировый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.326.T01.jpg","sha256":"e837af9fc6a670035dd1aacb0f129dcdfb303cb0fd6bb158b0d987ba13b611a1","expected_size_bytes":163437},"d862051f-a48a-59e1-a87c-c439c2aa90cf":{"article":"LNEDS25M.327.S01","material_id":"586bde8a-02b2-5be4-9dd7-b100a3bd9861","name":"M.327.S01 Бежевый грозовой","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый грозовой M.327.S01.jpg","sha256":"bde5947dd50f90e215257e2c86be4a03635c9bf2d7631cf9819dcbb7be253d9f","expected_size_bytes":163438},"517152a9-324d-5c83-8246-e6ff2eaee123":{"article":"LNEDS25M.328.S01","material_id":"fa7723b5-26ee-5c1e-8603-a4fbe0f29178","name":"M.328.S01 Бежевый льняной","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый льняной M.328.S01.jpg","sha256":"dad96c6f13e73173d226d76e11a6f9cc849923fe0908eb75bb1c3fac49e99885","expected_size_bytes":163437},"aaab0bf1-5ae4-5663-86d3-a9f556b4f339":{"article":"LNEDS25M.329.S01","material_id":"3fccb05d-cea1-532c-b82e-27589313707e","name":"M.329.S01 Бежевый зерно какао","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый зерно какао M.329.S01.jpg","sha256":"f6a4a5d3ac1d1016063ac3c4a4aca61b46f9e3936dfbefcd5f4212631e0233e9","expected_size_bytes":163437},"0311874a-f96a-5c65-9a38-1d7117f155b7":{"article":"LNEDS25M.330.S01","material_id":"88b5e0f8-479e-5461-8650-c0c28762b7c4","name":"M.330.S01 Бежевый дымчатый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый дымчатый M.330.S01.jpg","sha256":"4bb02df8ac24f8a9cfeaab69b4aa808e3d4eff23750ceb45d49c7e033ff85ce8","expected_size_bytes":163437},"6a268601-deb0-5905-851f-13c769b2bb21":{"article":"LNEDS25M.334.S03","material_id":"ad11bb25-adcf-55a1-9c41-2b309209d82e","name":"M.334.S03 Бежевый песчаный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый песчаный M.334.S03.jpg","sha256":"4672d21c197bd7e48b4dc9beb34ed1582f9d97c7a96c34939ff39f991898ae1f","expected_size_bytes":9533},"cd86e67d-f658-512c-b63b-a854c8c93345":{"article":"LNEDS25M.335.S01","material_id":"bbff56b7-90ed-5833-8ec0-3d09015639fa","name":"M.335.S01 Желтый лимонный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Желтый лимонный M.335.S01.jpg","sha256":"37ec9cb7d9f6cc61d4859ef2382a5ac062c7ab16f28197283bfe4fa9134c664a","expected_size_bytes":33417},"3e85594c-cfa0-5049-9d52-061e0a1624ec":{"article":"LNEDS25M.338.S01","material_id":"fd5baad1-5566-599f-9fa6-73eaa55e13b9","name":"M.338.S01 Бежевый кремовый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый кремовый M.338.S01.jpg","sha256":"20ff1d21d1d747891a9bf0e7a1a0bca4ff2d44ffbe6690524a0ae12ed4823816","expected_size_bytes":592696},"90c8c7e7-fef0-5e76-b1d7-5c8025d5b552":{"article":"LNEDS25M.344.S01","material_id":"bfe68009-704a-502d-90ca-33133d636306","name":"M.344.S01 Желтый лаймовый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Желтый лаймовый M.344.S01.jpg","sha256":"136b35c3d772182470dccf8f7fbbf8b0d5eca99f27f74439f9b5c05ca8155675","expected_size_bytes":592966},"7db896dd-1b24-5a8b-b873-631ee63d331d":{"article":"LNEDS25M.418.S01","material_id":"655aa300-1c0b-5cb8-b7be-39d526dca535","name":"M.418.S01 Серый туманный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый туманный M.418.S01.jpg","sha256":"144e4cf288fddda1e122c482b497a92ab93f33c456f789d41a0f1a3c5a258cc1","expected_size_bytes":163436},"cf647982-88aa-5c37-980d-f76cc918c3fc":{"article":"LNEDS25M.419.S01","material_id":"3bb87eb3-a18f-5507-b963-6b9a75133d76","name":"M.419.S01 Серый галечный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый галечный M.419.S01.jpg","sha256":"c7213c47a9c540ee6182f9d04a738316626980156ef72ec1654cc523d8134791","expected_size_bytes":163436},"8ab1d089-8109-59cb-9013-e57fc149344d":{"article":"LNEDS25M.420.S01","material_id":"56bbe9a0-d1cc-5a7a-888a-7441bcea220a","name":"M.420.S01 Серый гранитный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый гранитный M.420.S01.jpg","sha256":"87e05aac5259f003795129e3109086908d4520c5511a61fae549302c5f4d3a11","expected_size_bytes":163436},"d06e6586-a49c-56a4-a21b-7cf728811524":{"article":"LNEDS25M.421.S01","material_id":"f922cd30-64b9-5249-ab92-3d2659bb95e9","name":"M.421.S01 Серый доломитовый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый доломитовый M.421.S01.jpg","sha256":"266a88014153a8337d76bd91f7b34f1f4f1ef06bbaf5229d585a77c00eff8f0c","expected_size_bytes":163436},"80bc28eb-a35c-52e3-8705-3982c51c52a5":{"article":"LNEDS25M.422.S01","material_id":"8c443580-d26e-52e8-bc48-d3b4c669964e","name":"M.422.S01 Серый сажевый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый сажевый M.422.S01.jpg","sha256":"dfa0fa1da8ea18a06c63e6baecfbd767d5cfab672acaf2bf07536d85ed0f488f","expected_size_bytes":163437},"1930f7b0-4843-5577-988f-108fc13a460b":{"article":"LNEDS25M.423.S01","material_id":"af361a74-f696-5a39-a58b-0c83a2c93a43","name":"M.423.S01 Серый графитовый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый графитовый M.423.S01.jpg","sha256":"158232930e0a80819217c04b2590cd2b77d6979db3fec8dbd4823c87e101cde9","expected_size_bytes":163437},"7187eb3d-620f-5ee7-8f72-21c9b5daafdc":{"article":"LNEDS25M.423.T01","material_id":"5c3a87f0-27cb-5a6a-8dde-77fbe426a462","name":"M.423.T01 Серый графитовый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый графитовый M.423.T01.jpg","sha256":"158232930e0a80819217c04b2590cd2b77d6979db3fec8dbd4823c87e101cde9","expected_size_bytes":163437},"e93f875e-ac4c-573e-b8e5-f2550caf7df3":{"article":"LNEDS25M.424.S01","material_id":"eb4d7b40-88a8-51fd-b7a1-2d238a87b430","name":"M.424.S01 Серый пепельный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый пепельный M.424.S01.jpg","sha256":"6941153e7ebbdf894cbaf7dbfdc8799aa6f6c9156cd9913cf4b27eef0ebcd264","expected_size_bytes":163437},"5aa7f41e-98ab-5a3c-927f-5c4152aadd4b":{"article":"LNEDS25M.425.S01","material_id":"8b519bc5-1f50-556d-99a4-53cfd5a18997","name":"M.425.S01 Серый пасмурный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый пасмурный M.425.S01.jpg","sha256":"93edc3c1209806d1a9546a5e4fceb7bc0b8755c746dcf5cee316baf75bce9660","expected_size_bytes":163436},"fa3695b0-5b16-5365-8990-0530613ea84f":{"article":"LNEDS25M.426.S01","material_id":"2b510e3f-ede7-501b-9c0c-18d5a2b9ebbc","name":"M.426.S01 Серый сумеречный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый сумеречный M.426.S01.jpg","sha256":"fbbf49ccc45a832b1f00aceafabf2fa485135fe135c4deeb3b7b3f5327d89991","expected_size_bytes":163436},"bb1cad58-ffc6-585b-8749-27e526bb88e1":{"article":"LNEDS25M.427.S01","material_id":"6cceea36-24ba-5da2-ac5f-32371b243cf6","name":"M.427.S01 Серый вулканический","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый вулканический песок M.427.S01.jpg","sha256":"710d9cbb4be881633aa65d2a573f0cbd636863fc3350ea0db91f0c8e08bd1375","expected_size_bytes":163436},"1e41be51-47df-5bd9-ad12-a473b811a734":{"article":"LNEDS25M.428.S01","material_id":"9f260a9c-33de-577a-8749-79b7a5783f84","name":"M.428.S01 Серый древесный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый древесный M.428.S01.jpg","sha256":"0450529df1f922e27dec6406cf9d5eff58cea1f30ab83638887d882f20f740bb","expected_size_bytes":163436},"7a5e9c67-3311-5fd7-b761-4877580b2af4":{"article":"LNEDS25M.429.S01","material_id":"74ab219f-d444-5ba1-9390-cd1c01d9783f","name":"M.429.S01 Серый кварцевый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый кварцевый M.429.S01.jpg","sha256":"99ecf973b2e32984efb026887516cfaa7ac0b1d64ddf9ed6921180331faf9661","expected_size_bytes":163437},"9ae3e8f7-e776-5fd6-bdcb-66895c00f087":{"article":"LNEDS25M.430.S01","material_id":"b9e9bcdb-c463-5c0e-8a32-86f6a42a650d","name":"M.430.S01 Бежевый галечный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый галечный M.430.S01.jpg","sha256":"52fe1a01325305792f78e7b70aad205f8631b83a3c727532c74041c80074f2c8","expected_size_bytes":163437},"5fd74fb8-f3a2-5b28-8b35-b34a427ff230":{"article":"LNEDS25M.431.S01","material_id":"aa8ffb31-52ed-5f59-9f99-cf0768c053dd","name":"M.431.S01 Бежевый древесный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Бежевый древесный M.431.S01.jpg","sha256":"ebf364ddd198853b6920e1eb9fbcfdc3b8c36d0a9d5d78c0940388925ec9cc9f","expected_size_bytes":163437},"b2fb32c0-e9dc-50ae-ab66-619d93455f6f":{"article":"LNEDS25M.435.S01","material_id":"98a4f547-50d9-52d0-b12e-44b7f73923db","name":"М.435.S01 Серый бетонный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый бетонный М.435.S01.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"bc685253-c68d-5d59-b040-e7e4a56d73f0":{"article":"LNEDS25M.435.S03","material_id":"bc9279ce-5fc1-51b9-a49b-d2a23da84d02","name":"М.435.S03 Серый бетонный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\М.435.S03.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"035c499e-6441-5a10-90d6-0db795f99278":{"article":"LNEDS25M.435.W01","material_id":"99890da4-ca0e-57f2-9e48-cadd13197f22","name":"М.435.W01 Серый бетонный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый бетонный М.435.W01.jpg","sha256":"c706653615a07b7f44e352450a4bea609d33313461918ef121a8b297479a2469","expected_size_bytes":654},"f70f5653-a612-5a8a-828e-8dc658963444":{"article":"LNEDS25M.518.S01","material_id":"ccd9282f-222d-53e3-93b4-a115f0c89a50","name":"M.518.S01 Коричневый мускатный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Коричневый мускатный M.518.S01.jpg","sha256":"d3c2e8b1b730d53a2f90371cca3df93ddd8a806bcbd42b2c240dca345b4d4b77","expected_size_bytes":163437},"2f699ae2-7d77-5392-9ae7-073174b7eb4f":{"article":"LNEDS25M.600.S01","material_id":"2758a2b7-66b2-5d76-a031-a123397a491c","name":"M.600.S01 Серый  мостовой","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Серый мостовой M.600.S01.jpg","sha256":"78f3e538bac05b9e62766c7379d1d50a795c9eca1d14389823b5c3ce19f9a6d1","expected_size_bytes":163436},"9f28ba7e-7371-5371-bbe6-6bd179950e3e":{"article":"LNEDS25M.601.S01","material_id":"52bda559-7c90-5105-9b05-135e918f379f","name":"M.601.S01 Зеленый чайный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый чайный M.601.S01.jpg","sha256":"054d709663b3ecbdb1f38a1a91801c4f15387db8150f3f424008a173989c4f41","expected_size_bytes":163438},"ce121a27-47c5-5a99-9aac-e6ddb11ccaa7":{"article":"LNEDS25M.602.S01","material_id":"662caa4e-40f5-5424-843b-a3863869c170","name":"M.602.S01 Зеленый буковый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый буковый M.602.S01.jpg","sha256":"fcb5c816a24f34e5535f6f51953f5f46b7f16ce89a6f963c66f4f04f34be3d62","expected_size_bytes":163437},"fc519d76-0afd-5a0a-af71-f1fbbb41d754":{"article":"LNEDS25M.603.S01","material_id":"b7fb1659-8936-5322-975c-4f51d04a124f","name":"M.603.S01 Зеленый тростниковый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый тростниковый M.603.S01.jpg","sha256":"31383464de63c44fbc6a02e2d3f03f9c7f9149460d6410d307f2d68b7c00a159","expected_size_bytes":163437},"3a44861a-9d26-55d1-9989-d7583e7b12de":{"article":"LNEDS25M.604.S01","material_id":"5bbcbfc0-3390-570f-aec7-427b7d2a2b43","name":"M.604.S01 Зеленый еловый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый еловый M.604.S01.jpg","sha256":"27d6a69b432950b7424a9d79d0d00bef2474abde946ba82afc263b27342e5b75","expected_size_bytes":163437},"9ff4b48d-ce36-5f3e-922e-05c0695a8b62":{"article":"LNEDS25M.605.S01","material_id":"41647b4b-f701-5ecb-89f1-81a639677a94","name":"M.605.S01 Зеленый мятный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый мятный M.605.S01.jpg","sha256":"d554f884acdc8b5110bb7462894070ef21d98b52ccfbadb702072ce7e0df576e","expected_size_bytes":9531},"ba1274f1-30c9-5697-94b1-44c5261a7774":{"article":"LNEDS25M.606.S01","material_id":"e9a4f7e5-432a-5e26-8159-6f0edf0c27e8","name":"M.606.S01 Зеленый ментоловый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый ментоловый M.606.S01.jpg","sha256":"953e7be9a84b283fd2d28e56082ecb90014a5e1f0e30e851ec55019411db2fe8","expected_size_bytes":16054},"5b508ecf-bd79-5bb8-b472-b15d576a6712":{"article":"LNEDS25M.607.S01","material_id":"b0009dc8-ce2f-5f4d-b103-5aec45e2214f","name":"M.607.S01 Зеленый ивовый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Зеленый ивовый M.607.S01.jpg","sha256":"dca2ad079f88f83d53109b09359e466b34814b9d2c0587d8f87d852c9da029f4","expected_size_bytes":9533},"2a414d43-c070-5808-989d-4368a618e28f":{"article":"LNEDS25M.608.S01","material_id":"83a2b502-ce89-5ef4-aae5-9a9813a6c460","name":"M.608.S01 Голубой морской","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Голубой морской M.608.S01.jpg","sha256":"a56b1d80e9e482f40b7265f7ca48424d6337dad213dfdef631784d51796a6bc6","expected_size_bytes":634},"24d813bf-bd1d-54a4-ba21-ae1dcadd475e":{"article":"LNEDS25M.700.S01","material_id":"a2116f61-a00e-5ad7-95bf-60dc40cfc96e","name":"M.700.S01 Розовый телесный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый телесный M.700.S01.jpg","sha256":"0880b22791c1c4573890fe10f3469e186f1756cd74f6684e5e0217aa2f0cc588","expected_size_bytes":592739},"908527c5-c555-5d63-b987-02fe2dbcaa15":{"article":"LNEDS25M.701.S01","material_id":"c0595297-195a-5b22-bd64-96421d58a216","name":"M.701.S01 Розовый светозарный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый светозарный M.701.S01.jpg","sha256":"d32284084bbc89753c0aa7ddca60bad038dced2b8c7ed7eb08c5082040598871","expected_size_bytes":7632},"1b54ff43-9f33-5a48-b688-ae29e12c4aea":{"article":"LNEDS25M.702.S01","material_id":"8a6e2e1c-7cda-5158-b928-d265ae238b74","name":"M.702.S01 Оранжевый цитрусовый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый цитрусовый M.702.S01.jpg","sha256":"40f64b83315ad4499a2c8b426bc9cea0cc132b662fb914ac5d9fc7c2645db77f","expected_size_bytes":593155},"3cfbf109-97d8-564e-aa82-1778d8332343":{"article":"LNEDS25M.703.S01","material_id":"0474ae33-a4fe-5e43-86ec-ba0886c32de4","name":"M.703.S01 Оранжевый коралловый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый коралловый M.703.S01.jpg","sha256":"dce7811b3db14bae3af5a6944c63fb79973a796d155e4d9e18bc5186ea112c2d","expected_size_bytes":593004},"e0e77fb6-7d5a-5e07-84e6-7bba99ee6241":{"article":"LNEDS25M.704.S01","material_id":"e22cfc82-da0c-547d-a8ab-b71af6e39d1d","name":"M.704.S01 Оранжевый огненный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Оранжевый огненный M.704.S01.jpg","sha256":"7b2fdf7b17c0457412ff46036e6c16d8570c6f76b33a26ddb46494f0764db512","expected_size_bytes":593128},"d9cca4c6-93af-5fd9-a5b7-3cf09a1f2039":{"article":"LNEDS25M.705.S01","material_id":"ca9cf772-3522-5899-9b4c-c671e6f4c9f9","name":"M.705.S01 Розовый маревый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый маревый M.705.S01.jpg","sha256":"b8de1c4c6f0a8348fad38e034324e8567504ddb6a3926d5dc46d4005e7ee9142","expected_size_bytes":269580},"ba0b8c87-607d-5bd9-8dcb-f07c2544f9c8":{"article":"LNEDS25M.706.S01","material_id":"1e65cae9-78ab-5b87-be2b-9b8af29ac82a","name":"M.706.S01 Фиолетовый зимний","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Фиолетовый зимний M.706.S01.jpg","sha256":"56bfe96fe5fd971fa796c6fa9274e1f4f3417aa4d50e872f9badab3261b2775b","expected_size_bytes":12875},"44f7993f-15fe-5f93-a506-77458a4cb274":{"article":"LNEDS25M.707.S01","material_id":"eb106a23-cdd3-55e4-bbac-b2c12f8441ca","name":"M.707.S01 Терракотовый ореховый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Терракотовый ореховый M.707.S01.jpg","sha256":"f33c9bc8bb843c63d1cf857e676858d1a7ef7e3bf333ad9d4b089fcb2bcd8d2a","expected_size_bytes":282779},"c4c43e5c-068f-5c86-8ab6-27ffda037ec4":{"article":"LNEDS25M.708.S01","material_id":"2c946758-5ea6-57bb-9676-5909b0f34637","name":"M.708.S01 Каштановый чайный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Каштановый чайный M.708.S01.jpg","sha256":"1915c12adb1afccb50274818eb7e27b0039a4e20dbcc107192267906b08210a0","expected_size_bytes":662},"9b0699cf-dacf-53c8-aecf-54f42678877d":{"article":"LNEDS25M.709.S01","material_id":"c8b8db4c-2f7b-5252-880d-54fc4fa988f1","name":"M.709.S01 Розовый древесный","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Розовый древесный M.709.S01.jpg","sha256":"03bf4c1037335e55f8fe2468250ac1402c0799d0637669b2f6fb22e4657af8f4","expected_size_bytes":594},"3bfb6376-ff6d-52eb-9083-6c2b0997dcd5":{"article":"LNEDS25M.900.S01","material_id":"9090f264-76c5-53ca-881f-d8abfead80b6","name":"M.900.S01 Черный шунгитовый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Черный шунгитовый M.900.S01.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"e4b5f838-f006-5f66-b232-e2eadff1ae38":{"article":"LNEDS25M.900.S03","material_id":"97b3d437-822b-5a4f-8fe9-3bc97fecbfd0","name":"M.900.S03 Черный шунгитовый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.900.S03.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"74fe4503-6d9f-5852-a35f-8f16e573e4df":{"article":"LNEDS25M.900.W01","material_id":"ce396ae6-d13c-508b-9afc-7850871afc8f","name":"M.900.W01 Черный шунгитовый","thickness":25,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Черный шунгитовый M.900.W01.jpg","sha256":"545ce5c0fbd604adae965deb7345e2f4ea376ede55ae80187e32b8d8853b00c9","expected_size_bytes":728},"ed205ff3-362a-56f8-b34e-8823283a8142":{"article":"LNEDS38D.300.W01","material_id":"68102501-afa9-5c90-a56c-f575291c07bb","name":"D.300.W01 Орех Ставропольский ванильный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.300.W01.jpg","sha256":"314d1ac51c7e7f54af768209eba18ce933a7692e02fda6b494919daa14b49faf"},"b9c5ad49-4d9c-5a95-8d53-9db5aa98d6b3":{"article":"LNEDS38D.301.W04","material_id":"32eed2f9-cd70-5da0-b1ac-85f81a3e6682","name":"D.301.W04 Дуб Уральский ячменный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.301.W04.jpg","sha256":"b4364c9b4e8b6ab4a4dc7f31d43317bbf9cfc784584079942f9b060d504bb9ee"},"d7ea49c3-e218-57bf-8133-a413c4b4abea":{"article":"LNEDS38D.302.W04","material_id":"2e2ef708-e949-572b-b9cd-4a7103e90727","name":"D.302.W04 Дуб Уральский какао","thickness":16,"length":2800,"width":2070,"relative_path":"D.302 W04.png","sha256":"5b0b13fecb9953a02a83adc3d6af9e12229f8c6df3bccb2c3a0b364a13aff39b"},"32585b63-5d95-548a-a1d4-f893f28b6488":{"article":"LNEDS38D.303.W04","material_id":"8991a5a9-9054-5420-92d6-a3ac2a7650d6","name":"D.303.W04 Дуб Астраханский белёный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.303.W04.jpg","sha256":"ff0acf3559d90d87f4849dab843aabedb6d4fe091c715248a179bafed52558ce"},"a0a66a6d-af6d-531e-800e-e5fc397098cb":{"article":"LNEDS38D.304.W04","material_id":"ad3ac55e-a4b0-537c-a287-7a2f2269ccbf","name":"D.304.W04 Дуб Астраханский ржаной","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.304.W04.jpg","sha256":"0e818c01c7c99702d14ca2c508ec27751eeb050335840b80f403053e16403c53"},"e11fe6a9-cf94-5c8a-93d5-acc3ef3e93c8":{"article":"LNEDS38D.305.W01","material_id":"e60dfe8e-4800-5aa2-b048-529402c5ef7a","name":"D.305.W01 Ясень Тверской льняной","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.305.W01.jpg","sha256":"a186ce6878bff9416f42f3122127717557ff38d7cbb36341643d78ca7ded44c1"},"347c10ae-1a32-529f-b43b-9410542d3f90":{"article":"LNEDS38D.306.W01","material_id":"e5967b65-1304-5503-8ce6-1ee13b870dcb","name":"D.306.W01 Ясень Тверской ржаной","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.306.W01.jpg","sha256":"5f596a043b33982bf13a5555c0ce6b4d54f7926b4192bdb2de6cd0744d8aeef2"},"da2ae23a-958c-5a84-a004-d695112bd0e7":{"article":"LNEDS38D.307.W01","material_id":"0e2a29af-1f0a-5c08-a28d-c78fc526b387","name":"D.307.W01 Орех Ставропольский дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.307.W01.jpg","sha256":"fd9374220abb0b3072693ecb7203e038dc5dbd619a656a99d3e09c50480e802b"},"4806039e-1390-52b6-8ec5-a8cb8c968a57":{"article":"LNEDS38D.308.W04","material_id":"39a97243-7c9e-533e-aeb3-bb387cd5afe5","name":"D.308.W04 Дуб Ладожский ржаной","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.308.W04.jpg","sha256":"4667d275479892b205dd7a64dd872804fd4e28daed731f1185667d4f46f1b120"},"80db8a81-9de2-5705-8581-ed5dc2587a5b":{"article":"LNEDS38D.309.S01","material_id":"c4c9a677-9f01-5241-a85d-769e1994aacb","name":"D.309.S01 Дуб Елецкий гречишный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.309.S01.jpg","sha256":"2e582bfe607c1ed0255cc89b46435d8441f130dd05239059b6da386140aa5b6f"},"a356ffc5-b552-515f-8007-06a7eef75356":{"article":"LNEDS38D.310.S01","material_id":"a5020f04-f503-5110-ad7b-9c2cd9b1fef0","name":"D.310.S01 Бук Калининградский гречишный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.310.S01.jpg","sha256":"09626aeb8d8e69cf6c332e89005d9d753312e961028541abbb0dcc5080f5fc4f"},"306aa285-907d-5180-be3f-589daf0e20c4":{"article":"LNEDS38D.311.W01","material_id":"6d357663-b0a4-5e47-8b40-1533e7ba75d2","name":"D.311.W01 Вяз Ирбитский дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.311.W01.jpg","sha256":"e984c6cf8407ab390a191932b639a618d404e2042b32b8fce5838c86ea598221"},"331dddf5-96db-54f6-901c-3f431c9892ca":{"article":"LNEDS38D.312.W01","material_id":"94f593a4-aacb-5ad5-a594-583984cbf924","name":"D.312.W01 Лиственница Байкальская пшеничная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.312.W01.jpg","sha256":"6119c6744f1d997e9e9ba953ba92291d1a2fb55561ab994220d890a6f4b5f5ea"},"53da8f1a-3a03-5a45-b9cc-9c391ebd7f9b":{"article":"LNEDS38D.313.S01","material_id":"645ce206-c82a-541f-a572-612b87a05bea","name":"D.313.S01 Каштан Черноморский мокко","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.313.S01.jpg","sha256":"af8e7ca03f51629a8b817db0390f5e0759f115d586663e3d1bd08a242fff0d48"},"e6f857b7-1799-54fa-bb85-06fa0a030938":{"article":"LNEDS38D.314.W01","material_id":"b000e16d-fa5e-5e08-8bd8-2acf970b15bf","name":"D.314.W01 Каштан Адыгейский пшеничный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.314.W01.jpg","sha256":"c8af38337ccb5e5287b654dcde0b59dfb6ca782e3641ef3fcd69db8e103bf86c"},"971a8df2-9639-5789-a872-604e3562ec43":{"article":"LNEDS38D.315.S01","material_id":"ce586623-e6ad-5110-b5ba-a2628cdf9f5c","name":"D.315.S01 Каштан Краснодарский гречишный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.315.S01.jpg","sha256":"a557847b1ccccf6b1c56dd75d5a88dd34aa6a4116d67d0eba76f5a14e7e52101"},"d2d9126a-fba7-5e0f-962f-f6bcdee4d08d":{"article":"LNEDS38D.316.W01","material_id":"3ed1f683-f1f3-5eb9-bd47-d0533753a3ce","name":"D.316.W01 Дуб Владикавказский пшеничный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.316.W01.jpg","sha256":"4a8464b23858c9ba866c9615cd2d6f6f93a071cffdf201f013033c9697789121"},"cbc49c14-8514-5576-8d7e-5ce7a0ad9e12":{"article":"LNEDS38D.317.S01","material_id":"9fa11d93-aed2-5c96-8b82-ea63fab5f4cc","name":"D.317.S01 Дуб Елецкий пшеничный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.317.S01.jpg","sha256":"db62b44ec2c612332939196df88b4014959bc0d59fb4e928fee327c53e87b20e"},"58fb699e-0097-5583-b7c6-2d27d46cc145":{"article":"LNEDS38D.318.S01","material_id":"a2e6ae50-1c14-5664-aac7-0f73172915c3","name":"D.318.S01 Дуб Печорский ячменный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.318.S01.jpg","sha256":"c8aa4da429e05070468527b47a2831a534a1718554bdf7a46d5b5a2e8f106efe"},"51aa6e68-e181-545d-bcff-c4313cad24f4":{"article":"LNEDS38D.321.S01","material_id":"66bd7b7d-6554-5af4-bbf8-b82ca24fcda7","name":"D.321.S01 Бук  Калининградский мокко","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.321.S01.jpg","sha256":"e784ae0f15d3c58e2b9d758ae0501b36311a883448a8497e76753ffba6a2a5d7"},"0af8990c-934a-5a39-9c71-587b2ba732b1":{"article":"LNEDS38D.332.W01","material_id":"3770a84f-2e62-5fdf-a2c0-1329a1c7f32f","name":"D.332.W01 Сосна Выборгская глиняная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.332.W01.jpg","sha256":"e84a5a6374b401fd6bd041327d13f108bea4e79e7168f76b12c631e3244ece56"},"73446f45-3523-5e1c-ba03-37c83e9a5be0":{"article":"LNEDS38D.333.S01","material_id":"1f7780d5-c9ef-5e95-ad36-b4e9351c99e0","name":"D.333.S01 Яблоня Кубанская снежная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.333.S01.jpg","sha256":"fc9d478b251ece1b4ecb4f40e94d833d35474846f9c9bb838e361fc22d307c5b"},"dffc5e15-14aa-5fea-985e-5cedd9bc5388":{"article":"LNEDS38D.339.F02","material_id":"488b5fca-b867-5e7b-bb47-a9a119b2f0e0","name":"D.339.F02 Сосна Мурманская снежная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.339.F02.jpg","sha256":"b525524ddb435cdd22291662494b173d6dff352db78d19c49ba837cb2d7da951"},"7dca7fe4-465d-5fd9-a209-8b719a4317a0":{"article":"LNEDS38D.340.S01","material_id":"d6747eae-6723-5d0c-80b7-c695f7a27787","name":"D.340.S01 Магнолия Курильская ванильная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.340.S01.jpg","sha256":"7ca240d76cf1bf0c5209fd01a6341f76f0f89cb4452b9299a3e586a6a3a5deb2"},"c66d0a37-ee05-5bef-b6fd-212ab7ae0997":{"article":"LNEDS38D.341.W01","material_id":"4f70c18f-0154-584f-928c-2d664c18410d","name":"D.341.W01 Дуб Коломенский молочный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.341.W01.jpg","sha256":"128d1059f337ab081f315de8528d5600ac6094d0b80ec0ae09cf14034ea0c7b4"},"bd5fc1fb-8e86-5855-8118-1a0059b4c654":{"article":"LNEDS38D.343.W04","material_id":"7b7d85e9-19ab-5785-8eab-d075114f3406","name":"D.343.W04 Дуб Суздальский молочный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.343.W04.jpg","sha256":"2337da575abb18896fe496d959d8df135f2707e26c3eb040e7003f1371f7112c"},"5e032ac1-8468-59fa-833a-9408dfc36879":{"article":"LNEDS38D.348.W04","material_id":"f14987c8-f7fc-554e-85f9-219be0720616","name":"D.348.W04 Дуб Никольский белёный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.348.W04.jpg","sha256":"2c66e51aa1c3259fd809d7f6b83fecfe3e2a399ab1bebb6b0be70b66d6f6ac69"},"ba703d2b-e558-5f21-8860-b0e1702430e9":{"article":"LNEDS38D.349.W01","material_id":"3307d26e-7b41-5a08-9f5b-0a6432bc1ef5","name":"D.349.W01 Тик Белогорский дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.349.W01.jpg","sha256":"a7e8b78039a650ac0c7c6bec5c120bb0a27ae1a346607dbd00d91641239ba1c6"},"10a7876f-e8c2-5d13-b91f-d9faf10b32c8":{"article":"LNEDS38D.401.F02","material_id":"7f6f82ca-b3bc-582a-a5fc-c8e2d7cf197a","name":"D.401.F02 Орех Ростовский платиновый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.401.F02.jpg","sha256":"4baf2857d30ba4a432be8e9f529160ae0003c550159534d9dab301be75e60b05"},"976194e0-464f-5a26-a592-ee1b3168698c":{"article":"LNEDS38D.402.W01","material_id":"ef07b6ca-3e98-568a-b930-ef96d60b3f6a","name":"D.402.W01 Кедр Енисейский дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.402.W01.jpg","sha256":"f6c7475adbf10dd21ab45df8adb20360bf2a8f6e97f4e635a331d49c0933bd23"},"bc868bb9-d95d-5158-9650-db1e57157473":{"article":"LNEDS38D.403.S01","material_id":"4f3ce9f4-797e-57c3-a3cc-a240aeaaa9de","name":"D.403.S01 Дуб Елецкий дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.403.S01.jpg","sha256":"ea00bdfc02095f2f3f79e58d0d548af024bc737141ad24ce688d75b514fb28a8"},"2731d64d-61c3-5636-a48b-64cf175f843b":{"article":"LNEDS38D.408.W04","material_id":"b421b874-0e5c-5d9b-bf3f-9f8da340e9ef","name":"D.408.W04 Дуб Муромский какао","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.408.W04.jpg","sha256":"95fcfbd2e19f52e97f1450f3ccb4a5332a9a02397f47abb42bb43969e7f8a2fd"},"cabc179f-f1fc-5582-9288-256f7739768c":{"article":"LNEDS38D.409.W04","material_id":"aa848aa7-02f5-5b14-bbd4-4c4a30ce4cc7","name":"D.409.W04 Дуб Подмосковный снежный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.409.W04.jpg","sha256":"073d9facc1dc876909e60faa42c11b7ea7ae85812df783a0db4e579687c4baf5"},"3d6a6ea5-7852-53f2-a430-49dfdef20672":{"article":"LNEDS38D.433.W01","material_id":"46f5ec34-7eb5-5015-b924-b2451f1ea6d7","name":"D.433.W01 Сосна Выборгская ванильная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.433.W01.jpg","sha256":"ee3e7b1e818e8686504e457fef4dc82b1c02198be6a8dfd5dd13a97442939fc2"},"a21b2510-7129-57fa-9156-dbf797f2c22e":{"article":"LNEDS38D.500.S01","material_id":"7cd7acec-a184-53ce-be72-d570245c8e62","name":"D.500.S01 Орех Ростовский гречишный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.500.S01.jpg","sha256":"7ae3d9610ebf9cf3a14e088e967c05957b9a6026a3b1ff3a936533d25703b18e"},"91b66f0f-3b99-549d-b1da-70cf6de6f12e":{"article":"LNEDS38D.501.F02","material_id":"c53c5b96-a7cb-57dc-8f97-d6848ad25420","name":"D.501.F02 Дуб Волгоградский лакричный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.501.F02.jpg","sha256":"22c0badddbd40946ec16f3d82707f2ca60274eb8e39fd17fa69abe6daa12add9"},"64ba0c2f-aef1-5994-9921-3af2dc2717d1":{"article":"LNEDS38D.502.W01","material_id":"79e7e8fb-f11e-5a17-a4ee-aabd8bea0e03","name":"D.502.W01 Ясень Тверской лакричный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.502.W01.jpg","sha256":"769e549284b8436694f0ac0fca3683163e559c50d3b062d92829c55930301156"},"6f2ccd62-a079-5173-86e0-11f07bf49284":{"article":"LNEDS38D.503.F02","material_id":"b53c585b-5044-58ff-aad4-4289d3ad52ba","name":"D.503.F02 Ель Дагестанская шоколадная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.503.F02.jpg","sha256":"6c07e6e6070ee3a440091c3c021039c381b38831032cb1b94842374b47d6db84"},"d1545bbb-302c-5ddf-9dd6-ce3f67e6563f":{"article":"LNEDS38D.504.S01","material_id":"092b03e3-5ee8-571a-ac8e-1d022de33492","name":"D.504.S01 Каштан Черноморский шоколадный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.504.S01.jpg","sha256":"59f293d667cb96b1161caf03efa39bdd2d78c68944b9b75c2a6c31cd07981746"},"e471a944-f324-5a46-9cd0-d0c54f25ffe0":{"article":"LNEDS38D.505.W01","material_id":"011c2bc5-c95c-5c1b-9b4c-a0a2a26ddaa6","name":"D.505.W01 Каштан Поволжский шоколадный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.505.W01.jpg","sha256":"daea603612b6dcc3eab4be12396a97fb50ae2f88a274018e60c24e1fda9e4a3a"},"8d373261-37fd-5a0d-af06-a2d62aafc593":{"article":"LNEDS38D.506.W04","material_id":"2f7fafd2-4478-542d-b2a9-f9fc8ac81189","name":"D.506.W04 Дуб Старооскольский гречишный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.506.W04.jpg","sha256":"29ca04f53a5ecb55c6300b4a09797afdc7a6d3189a3840e0e8388ab2d475ad9b"},"b9346ae6-cdeb-5d2e-9ba1-ca7e8261cd62":{"article":"LNEDS38D.507.S01","material_id":"42d4cf08-dd63-504c-a590-01257e1a5609","name":"D.507.S01 Орех Светлоградский какао","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.507.S01.jpg","sha256":"761e99ebade02a33b48cd4d523b888c64eac9538c9d7d79feb066129ce0d974e"},"f02279c0-2a34-54d0-a54f-1e99cc6b3de8":{"article":"LNEDS38D.512.W04","material_id":"ce0f252f-0dcf-5790-bf4f-aee42b0c138f","name":"D.512.W04 Дуб Казанский глиняный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.512.W04.jpg","sha256":"1ca0867a54b60bf30bd8f6e0f52d1fd5f907ebe5c283419829c27b3eb535ff23"},"5ce5a7fe-ecb8-54f5-be8c-45ab5947071b":{"article":"LNEDS38D.513.S01","material_id":"51997518-6047-5550-a954-79edd012172a","name":"D.513.S01 Дуб Печорский кофейный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.513.S01.jpg","sha256":"9c5db62216e12a87fb5f40af9f1ec7fde35f6762ddc1f7ed8a96754361dfa2a2"},"02f8cb69-12e2-5417-a05e-0861175fb53d":{"article":"LNEDS38D.514.W04","material_id":"9ae3f12d-8075-520c-b54d-47b599092247","name":"D.514.W04 Дуб Владимирский ржаной","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.514.W04.jpg","sha256":"9b07d6fc520008b09c993f1ac4d1101da81f02ed68b616a9092f19f71de3bbda"},"932f20b2-8293-55ba-aa80-d62cc2e14c3e":{"article":"LNEDS38D.516.W04","material_id":"d35b1f24-782a-5834-812a-4aad912d6dcb","name":"D.516.W04 Дуб Савинский шоколадный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.516.W04.jpg","sha256":"a47fcdd88a2398555abc3031a295b418777b5419dc89e59dd956a7b932b71dc0"},"e4c85437-f9bb-597e-bf01-29c0dc003088":{"article":"LNEDS38D.517.W04","material_id":"3ec8edd5-975d-5705-b4b1-822f0769b6c8","name":"D.517.W04 Дуб Муромский глиняный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.517.W04.jpg","sha256":"6813fb0ad8ec3a1f0ea0238adb19334fefa9cae8b4d75e53eee3fe9d380c2edd"},"3eaff520-4fee-58ca-aa7c-0b9276a31ca5":{"article":"LNEDS38D.519.S01","material_id":"75871f38-8ec3-5912-b705-7f4a8ac39b35","name":"D.519.S01 Орех Ростовский глиняный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.519.S01.jpg","sha256":"824b3103b5f73e57016802d4f4889e373ba707601deacf01859d94cd71c8b2c0"},"b624e4a3-3260-5dda-8aff-d0db89e16b66":{"article":"LNEDS38D.520.W04","material_id":"c36452e6-a406-5015-a78f-333d3ec30b88","name":"D.520.W04 Дуб Уральский гречишный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.520.W04.jpg","sha256":"e9745e62ae18bd7147751bb1c9e3f51f25f4dba222de277de6b51f77fa4c6fb5"},"1c2782c9-7300-58c9-9b03-e762c5e7537f":{"article":"LNEDS38D.522.W04","material_id":"1f8804b5-e971-541c-a8f3-90dfb28ec111","name":"D.522.W04 Дуб Орский никелевый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.522.W04.jpg","sha256":"bab282d5dd096e08bc5d99c6eb83ee3a63b70c86f7b4933480669afc8ea0667a"},"07d41327-e8be-5259-8944-c1e2d9545fb8":{"article":"LNEDS38D.523.W01","material_id":"dd9fcf13-a377-5dbd-bb70-1fdd685b8356","name":"D.523.W01 Каштан Поволжский глиняный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.523.W01.jpg","sha256":"bc34861289f097d8b61e7a1fe3c1ffe73a2e44c0fba96f05cba6578a25a5cbfa"},"17c75d2b-5047-5bdc-8ff8-1bc2f61e09b6":{"article":"LNEDS38D.524.S01","material_id":"e349040e-2bb3-5c59-8388-a8a0afd0b82c","name":"D.524.S01 Орех Ставропольский какао","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.524.S01.jpg","sha256":"2023e9d6dcef310eedb78eb60c3b7648806464624d256b07732a67404eb1b9ec"},"e9ea21fa-03cc-547c-ad52-e63f46c6c109":{"article":"LNEDS38F.323.T01","material_id":"f1d15bd3-344b-564d-af97-1c06e3e11d63","name":"F.323.T01 Мережка Московская льняная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.323.T01.jpg","sha256":"e732de9169ef2c519bfc834fd6d45beee82e93eba2122aa1ae5817d3c78231f3"},"479a82c8-9a98-5b66-8ef3-a34f63f1166b":{"article":"LNEDS38F.324.T01","material_id":"a359b54b-94ae-580a-abcf-8b1f7e34746b","name":"F.324.T01 Лён Тверской молочный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.324.T01.jpg","sha256":"467b09397f1a975cdb92ed2cac88e2df8bc8bcea734d65688c4cae4a9ec5b6e2"},"606657c5-20c0-51b5-a20f-a88f3dff0e56":{"article":"LNEDS38F.336.M01","material_id":"0edd1080-6db4-56b8-a5ad-0451861464bf","name":"F.336.M01 Латунь Барнаульская сатинированная","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.336.M01.jpg","sha256":"a294ca151fb6b62bb218e8b452dd38bede2d112b8f26cab2679d8ba37f045e81"},"7910d713-900f-5884-988a-0c06c192d62f":{"article":"LNEDS38F.345.F02","material_id":"5f3d956a-3491-5c36-b695-143097a9e188","name":"F.345.F02 Кварц Петрозаводский дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\Кварц Петрозаводский дымчатый F.345.F02.jpg","sha256":"c78be591af15cf41b78cc72d1f4d8a5751ed3f2e90743f135f69714b1a1c35bd"},"93ddb023-27b1-52bd-b4e0-d8e7d96ca3a8":{"article":"LNEDS38F.346.M01","material_id":"558c76fe-2742-583c-a453-32569866b2bb","name":"F.346.M01 Золото Амурское белое","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.346.M01.jpg","sha256":"3870f07350540dc921f9c435840a2e0364828e7a68da3e7fc41691ec71996e24"},"df483c1a-fa1b-53c0-9536-153dc6ea0f1c":{"article":"LNEDS38F.347.M01","material_id":"4998676b-11de-5825-9069-7d93bea46dde","name":"F.347.M01 Золото Амурское розовое","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.347.M01.jpg","sha256":"d35f4bb9ddc5ea1edcbd577af54976eccbd72df87f33e5e7604e6ac3bd28cdcb"},"6a4c7f9c-9f80-50df-9d8e-547e0854374e":{"article":"LNEDS38F.400.M01","material_id":"89b156fd-208c-5d93-8b5c-0e883e9c52ce","name":"F.400.M01 Серебро Чукотское черное","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.400.M01.jpg","sha256":"54d81582c8c29f75a02442b2316dd824bc03aaa9755a39ed240250e9cb25fdc8"},"3a13bb77-48bd-5de7-80a7-fa2a9c024fb7":{"article":"LNEDS38F.404.T01","material_id":"e49e965e-c38f-5482-afe3-c24d4741791c","name":"F.404.T01 Лён Тверской серый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.404.T01.jpg","sha256":"39325042e4482d249aa2329326184aaf6c079db52c127b55856e9192f9d7af51"},"26bc180a-933d-5f30-b22e-448eb34f0dfc":{"article":"LNEDS38F.405.M01","material_id":"4631d408-2679-52f0-ba8f-01b0e6ef5bf1","name":"F.405.M01 Серебро Чукотское дымчатое","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.405.M01.jpg","sha256":"28b8a57db0bc6fb520cde0fd113f29aaeb77fd4601dcea76eaaf41dc428a7950"},"d786bf32-ab55-54a8-a0aa-a4a1a5fe8531":{"article":"LNEDS38F.406.F02","material_id":"cdb0643e-b23b-54f9-936a-1a05edfd592a","name":"F.406.F02 Бетон Норильский угольный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.406.F02.jpg","sha256":"b87afdfc989f076a2c70878427be991c8cab3ed6b63fbdf573b8c42dda53c0a8"},"fa27d5bc-3f50-5007-819c-6b2c2c5b9a18":{"article":"LNEDS38F.410.F02","material_id":"b38902f3-2e17-5f03-8cd4-8eaef5b6b50e","name":"F.410.F02 Известняк Ленинградский дымчатый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.410.F02.jpg","sha256":"4986dc4a258f30efc27d37c224a9bc01aae4e9a89df5fe128fd450501fa66f99"},"ae66b924-7463-599f-b07b-c30c00810a04":{"article":"LNEDS38F.412.F02","material_id":"7e1a9418-6f50-587c-882d-f5f529968b07","name":"F.412.F02 Алебастр Павловский серебристый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.412.F02.jpg","sha256":"3e0e6ecc1b8289d639dfe0abf46dff9ab0b1d5245caf7ea356ac9055e5895d25"},"66620ee1-2851-560d-9553-087d51a338f8":{"article":"LNEDS38F.413.F01","material_id":"4c2869a6-04f2-5fea-9b3a-0d6222f9af0b","name":"F.413.F01 Сплав Белгородский светлый","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.413.F01.jpg","sha256":"01883091a612ed3055f6fee0d7c450ad8ee7125cab0c845eb176ad75ae52f687"},"7002ff6a-cba2-5d06-9677-8c2342c93a67":{"article":"LNEDS38F.414.F01","material_id":"f16268e7-8b38-5ea7-bae8-0a5a5197ceca","name":"F.414.F01 Сплав Белгородский темный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.414.F01.jpg","sha256":"ed28afb044e8870376f744a5c64ddc75420ea7ddbd194e2816b45c46ede86cbe"},"ae12c57d-0c3d-520e-b5fd-058a70de6a41":{"article":"LNEDS38F.416.F02","material_id":"16313042-1786-5bd4-9749-58bb9d166e30","name":"F.416.F02 Сланец Алтайский снежный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.416.F02.jpg","sha256":"a152e6af5fc0dd0249854c246f73ec979cbc10cfc87adea7c01be056a6190984"},"0b361d88-7eb8-5250-a43b-5a54303d25c5":{"article":"LNEDS38F.417.F02","material_id":"fa28623e-8d3c-5e32-aaf1-07ca579578df","name":"F.417.F02 Сланец Алтайский смоляной","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.417.F02.jpg","sha256":"a8612acec731294fb5ada090955d5dd1bb4d11283db767d88f9d7f5d4c9861c7"},"ac0bce5e-6cd8-58b4-a21e-87b6b7f9c532":{"article":"LNEDS38F.434.F01","material_id":"04da3db2-939c-5ed2-bcbc-9b588824cdf3","name":"F.434.F01 Цемент Вятский туманный","thickness":16,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.434.F01.jpg","sha256":"0aa23c9c59f6973dac5647b8da3153a8790101da800f5df2e8fff28845c1b036"},"1a80fc5e-b91d-5f75-958b-13945e62a5de":{"article":"R011","material_id":"7deff827-fa44-5c07-8e0e-2dd5882caf4a","name":"МДФ PerfectSense SMART Мягкий фисташковый R011 MS/ST7","thickness":18,"length":2800,"width":1220,"relative_path":"EGGER\\R011.png","sha256":"fdcdd8c9901d17ff4e42b37f62c148949bba39f7e2da4d82112e876c2afcf7e7"},"ed0cb252-fcfc-5f77-a83a-688361c00261":{"article":"TNEDS08D.350.W06","material_id":"cbfca5d7-1719-5fd7-a0b5-e1bb152c90ff","name":"D.350.W06 Дуб Ялтинсикй имбирный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.350.W06.jpg","sha256":"2d753cf84d7a92df7c9046c8e0c243a46f2759db120115a9d1a34cee543363de","expected_size_bytes":14210387},"f43caf38-3963-5282-9507-11184579a6b1":{"article":"TNEDS08D.351.W06","material_id":"899a130a-4c70-5539-9fa7-dd6fa022a0e1","name":"D.351.W06 Дуб Ялтинский мускатный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.351.W06.jpg","sha256":"cb0dd1b0849f911d376312d7438aa26616d43a15078d93ca2183b006b88df1e8","expected_size_bytes":18614126},"d09fe9e5-5b38-5965-9f5e-459683172933":{"article":"TNEDS08D.525.F05","material_id":"77adda8b-f1dd-5bf9-bad6-37a19e68fa70","name":"D.525.F05 Тис Сочинский ванильный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.525.F05.jpg","sha256":"655eaf2cd3fb92b8206fd499f35a18d370dcbd26208f39f2395bbb300af4079a","expected_size_bytes":19744827},"d2683a2f-b9ff-5e5c-a830-316d1ef1476f":{"article":"TNEDS08D.526.F05","material_id":"58ba2292-7eac-52f7-b63d-72b26276c697","name":"D.526.F05 Тис Сочинский черный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.526.F05.jpg","sha256":"9f5ec4fe7c0baae7172d5e45e7208e090eaa3142c39e31bc7c831ef15fe21534","expected_size_bytes":20865283},"749617f3-3497-59cc-8e03-33c11db7e18b":{"article":"TNEDS08D.527.F05","material_id":"009cd76e-b481-5155-b4de-1fe61e51bb7e","name":"D.527.F05 Тис Сочинский чайный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.527.F05.jpg","sha256":"82e30027661f6e64934b059d9d9f997917eac709b66769f890450fc8fc3303ed","expected_size_bytes":24124393},"c78db781-d4f4-55e5-8b97-8e6419433a53":{"article":"TNEDS08D.528.W06","material_id":"18a2bb77-f396-579a-a827-c038cb569855","name":"D.528.W06 Дуб Ялтинский трюфельный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.528.W06.jpg","sha256":"87b5a16732ac76100ef08f2feddde3e6d90c33ff1d1aa28b23230797216c7fa1","expected_size_bytes":13713740},"2195cd25-4987-5699-a115-c0249cee414a":{"article":"TNEDS08F.434.F03","material_id":"4c9f394d-7709-50b9-a86a-66fe4f1c8d5e","name":"F.434.F03 Цемент Вятский туманный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.434.F03.jpg","sha256":"011827e0ae7d791ffcadaa5fe99c8035e7448b9c063f724467640cc39a6f0ce7","expected_size_bytes":10188308},"a343cfcc-12fb-551d-b43f-5fe62e678b17":{"article":"TNEDS08F.436.F03","material_id":"8fdb2470-a5d8-5a65-b54d-fcc250774e4e","name":"F.436.F03 Кварцит Челябинский хрустальный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.436.F03.jpg","sha256":"40f3e07a4a9e3c9a8702d00bf874053c1c80eae27b960b6768b5afc171e54a03","expected_size_bytes":12307613},"679a8722-e6b3-518a-bea7-de5cd100359a":{"article":"TNEDS08F.437.F03","material_id":"2e91a6ee-b4ad-5c87-bacb-202506a0f236","name":"F.437.F03 Кварцит Челябинский дымчатый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.437.F03.jpg","sha256":"0d20207eb76a35138f8c2e245813fdee42e0e60cf853d82a11c77bffe46c0d84","expected_size_bytes":14856215},"1c416afd-8af9-5141-b262-1c77c865010c":{"article":"TNEDS08F.438.F03","material_id":"7f2be171-0651-594d-8a91-5a265849fe99","name":"F.438.F03 Песчаник Кемеровский грозовой","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.438.F03.jpg","sha256":"a9d9d19ca80d5d86b3407a56b5d564724e68c9560377bb388fed4c97a86a2735","expected_size_bytes":19030973},"0c895dd7-ae11-5b91-aab6-18447cf71841":{"article":"TNEDS08F.439.F03","material_id":"744a1b4f-ef49-5914-9deb-cb98ce919d2f","name":"F.439.F03 Песчаник Кемеровский антрацитовый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.439.F03.jpg","sha256":"6c7b79a9b7a1ef894815a7a9abdeddcacbc84121275cfc5ae58841fd8462eb75","expected_size_bytes":12215332},"ece34b05-040e-53bb-8330-dc99de037823":{"article":"TNEDS08F.440.F04","material_id":"d69c0d39-7eed-5b52-80f6-5210de504b5e","name":"F.440.F04 Береза Карельская пепельная","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.440.F04.jpg","sha256":"dbbe1e1c17dc2c28d05b0f74f89e5413b7793ee1c741fb6e98efd9382970f453","expected_size_bytes":18556770},"d9fc3ab8-73fc-54dc-8060-6464a139844d":{"article":"TNEDS08F.441.F04","material_id":"5fb4b2e8-9614-57a6-9f34-437997736e9e","name":"F.441.F04 Береза Карельская табачная","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.441.F04.jpg","sha256":"9739d96e1e6c288ed74f3d201bfaf28be71e46d68bd7224e4dd01ec7b07e64aa","expected_size_bytes":20337612},"fd9a8623-8369-5a5f-9172-adac3924baad":{"article":"TNEDS08M.102.F05","material_id":"efaffb63-7187-5284-a56a-17385b038926","name":"M.102.F05 Белый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.102.F05.jpg","sha256":"2fadfb8a5bc28124cb837f08471f8bc7594a522d60333a2a59a50986a8a75e0a","expected_size_bytes":140412},"3969aeed-3f6c-5459-9dfe-05124941124c":{"article":"TNEDS08M.102.S04","material_id":"88fdef20-00cb-5dce-a8de-96a771bf677d","name":"M.102.S04 Белый облачный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.102.S04.jpg","sha256":"2fadfb8a5bc28124cb837f08471f8bc7594a522d60333a2a59a50986a8a75e0a","expected_size_bytes":140412},"7e7fff8b-aeb4-597d-9466-37d78b1f86eb":{"article":"TNEDS08M.207.F05","material_id":"8f971e72-78f4-5778-ba88-cc45e81fddda","name":"M.207.F05 Синий Байкальский","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.207.F05.jpg","sha256":"6c89b2c54787e41731c48ee4dc8ea7c9e5c685ef6baf4134c19ac896b519d58d","expected_size_bytes":624002},"f1bda636-8f77-5b52-ad69-6c236a75b4e2":{"article":"TNEDS08M.207.S04","material_id":"1c1285f0-d489-5623-bf02-f6ec912b79f6","name":"M.207.S04 Синий Байкальский","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.207.S04.jpg","sha256":"6c89b2c54787e41731c48ee4dc8ea7c9e5c685ef6baf4134c19ac896b519d58d","expected_size_bytes":624002},"c48aa777-caed-5ea9-b41d-f6f5ac668717":{"article":"TNEDS08M.326.S04","material_id":"72581623-862c-50fb-897b-6fc584af6616","name":"M.326.S04 Бежевый кашемировый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.326.S04.jpg","sha256":"f6f9c0038ec45c27e3ba969bd6219fbc49ca8688e38f11a76ea1ab65b6dfded7","expected_size_bytes":34855},"c226492c-8fab-5223-85ba-3bab684861f2":{"article":"TNEDS08M.327.F05","material_id":"9333ee7b-ea4d-5e82-9f9e-81df41d4fd14","name":"M.327.F05 Бежевый грозовой","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.327.F05.jpg","sha256":"bdf013d9433b44818c0881cf6db950d06e02fdc7530cabbf9d8f93196063b690","expected_size_bytes":34855},"5190befc-21fd-5566-b852-812c80a0a0bc":{"article":"TNEDS08M.328.F04","material_id":"b1b21110-94e5-5f8e-b927-8e9d3df0fa17","name":"M.328.F04 Бежевый льняной","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.328.F04.jpg","sha256":"41096151d549acd0ef17a92bb8b74df55fc52e970870ee43a4ec9741e327883e","expected_size_bytes":34853},"e4513498-355d-5a89-9e99-92222b9418bd":{"article":"TNEDS08M.418.S04","material_id":"4ed8a64a-9e06-5d98-85bc-c61e3112b05d","name":"M.418.S04 Серый туманный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.418.S04.jpg","sha256":"619e23749096b60af822c828c7e1e7fb318f853d64183f9d7ba7de4edbf1fb02","expected_size_bytes":34851},"2bdb7193-fe0d-50f9-941a-cf4430a685c2":{"article":"TNEDS08M.421.F04","material_id":"f0b0a5d0-24b1-52d7-bf9f-62f85b167319","name":"M.421.F04 Серый доломитовый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.421.F04.jpg","sha256":"cedd20c45c6f43a7a691d048235a27ff56fd4086bf453facc5530c86c52c8772","expected_size_bytes":34851},"d5ef3d60-a5c8-5553-84e7-c437b9efaab9":{"article":"TNEDS08M.421.F05","material_id":"ee69bc41-863f-521d-ac23-1ce647a2df33","name":"M.421.F05 Серый доломитовый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.421.F05.jpg","sha256":"cedd20c45c6f43a7a691d048235a27ff56fd4086bf453facc5530c86c52c8772","expected_size_bytes":34851},"3916e338-0580-55ed-b1a2-9f9abee4d2b4":{"article":"TNEDS08M.429.F05","material_id":"6422c54a-a9ab-5b80-9ab5-9c2b273179ef","name":"M.429.F05 Серый кварцевый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.429.F05.jpg","sha256":"31db5e8489ab5009e7700728ef6cce8c3fa35b915afea265f2331ed10f9dcf7c","expected_size_bytes":34853},"5f3e0e90-85fe-521d-b3f7-1447a19379f7":{"article":"TNEDS08M.431.F05","material_id":"4f8fb44e-9308-5183-b854-02316044e382","name":"M.431.F05 Бежевый древесный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.431.F05.jpg","sha256":"ebf364ddd198853b6920e1eb9fbcfdc3b8c36d0a9d5d78c0940388925ec9cc9f","expected_size_bytes":163437},"84c04ce8-7843-5a46-bcff-0bbaa09b766b":{"article":"TNEDS08M.431.S04","material_id":"95bd3664-c265-5adf-afb2-b5801a4a87ba","name":"M.431.S04 Бежевый древесный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.431.S04.jpg","sha256":"ebf364ddd198853b6920e1eb9fbcfdc3b8c36d0a9d5d78c0940388925ec9cc9f","expected_size_bytes":163437},"a8620db8-d15f-5b3c-96b1-5fd482838fb6":{"article":"TNEDS08M.435.F05","material_id":"a19153e9-877c-5043-aced-724a02466bc7","name":"M.435.F05 Серый бетонный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.435.F05.jpg","sha256":"c23e436d9182e54eaca435406e5d89df3af8a9d95d9a2e86b948dd7d9034a3c1","expected_size_bytes":2260},"e7d3ab5e-e45d-51eb-a6bf-b1fb6316c17e":{"article":"TNEDS08M.435.S04","material_id":"17acbc63-d0c0-53b2-b884-938f6f0f27f0","name":"M.435.S04 Серый бетонный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.435.S04.jpg","sha256":"c23e436d9182e54eaca435406e5d89df3af8a9d95d9a2e86b948dd7d9034a3c1","expected_size_bytes":2260},"7f8d34ff-7bbf-5c6d-8a49-6be95f35ae70":{"article":"TNEDS08M.600.F05","material_id":"bffb1e9f-0178-5159-96ae-8a46cf374653","name":"M.600.F05 Серый мостовой","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.600.F05.jpg","sha256":"73431ab49dde9fe1f163facf234244bca7dcda50ffce917b752c2c66f5612d41","expected_size_bytes":34851},"5a0073d7-a825-589b-be0d-bcdc0d961b18":{"article":"TNEDS08M.600.S04","material_id":"f9bdff1e-273c-5248-8f33-a5603fa47ae0","name":"M.600.S04 Серый  мостовой","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.600.S04.jpg","sha256":"73431ab49dde9fe1f163facf234244bca7dcda50ffce917b752c2c66f5612d41","expected_size_bytes":34851},"8195e015-f7ce-59be-ad5d-c17cf5143aaf":{"article":"TNEDS08M.604.S04","material_id":"857454f7-e762-5d9d-81a2-b106c242888e","name":"M.604.S04 Зеленый еловый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.604.S04.jpg","sha256":"27d6a69b432950b7424a9d79d0d00bef2474abde946ba82afc263b27342e5b75","expected_size_bytes":163437},"8ecbabf4-6dbd-5694-8bee-efabec873ffe":{"article":"TNEDS08M.609.F05","material_id":"631f55e8-a61c-54ed-ac38-d3b504522a65","name":"M.609.F05 Зеленый Таежный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.609.F05.jpg","sha256":"ab19316ff0a03b3e8a171a0c5c7e987a11e7bce9f7eb9b0571bc1d16a367bf0f","expected_size_bytes":138218},"3d770e78-ebbe-5acd-94c4-00647f987009":{"article":"TNEDS08M.609.S04","material_id":"e0bf3bba-c280-5827-af10-c408e7af0482","name":"M.609.S04 Зеленый Таежный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.609.S04.jpg","sha256":"ab19316ff0a03b3e8a171a0c5c7e987a11e7bce9f7eb9b0571bc1d16a367bf0f","expected_size_bytes":138218},"1814212e-79c1-59a9-b9a7-7a8cf9029998":{"article":"TNEDS08M.708.S04","material_id":"4027ae13-b2da-5d34-9893-dfd57d12ce1d","name":"M.708.S04 Каштановый чайный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.708.S04.jpg","sha256":"1915c12adb1afccb50274818eb7e27b0039a4e20dbcc107192267906b08210a0","expected_size_bytes":662},"e885650a-a4c9-511f-8179-74ee4ed02df8":{"article":"TNEDS08M.710.S04","material_id":"9ce7db8f-1cec-55d9-a64a-0f62d68fd90f","name":"M.710.S04 Терракотовый степной","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.710.S04.jpg","sha256":"b3e8494c444772feb6501d41205624b02b3b6fa0804e0e13b832b2b91131b449","expected_size_bytes":186661},"8756118a-935d-560b-85a3-4bc76cbe3861":{"article":"TNEDS08M.711.F05","material_id":"be8af3ce-54fa-514e-b9fd-ec12f7a5738e","name":"M.711.F05 Охровый красноземный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.711.F05.jpg","sha256":"7840e7a13a9b8c4127304fba9a8fd57f2797101d59ba7fb1955b031cddc52539","expected_size_bytes":66321},"2e43ba12-c7dd-5035-a81e-5e79170ddd51":{"article":"TNEDS08M.711.S04","material_id":"8312f871-e401-5c1a-aead-c16991d7eeef","name":"M.711.S04 Охровый красноземный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.711.S04.jpg","sha256":"7840e7a13a9b8c4127304fba9a8fd57f2797101d59ba7fb1955b031cddc52539","expected_size_bytes":66321},"8303b836-ee2b-5d6d-ac40-6d322d247680":{"article":"TNEDS08M.900.F05","material_id":"cb58066a-0240-52d0-9009-0017b7468ee9","name":"M.900.F05 Черный шунгитовый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.900.F05.jpg","sha256":"ce1321176d1c386212f3a433e55d7e1397b9bb719153355c27d8a857d6cbd54a","expected_size_bytes":43950},"36da3705-3a9f-5bc4-9e23-2b8ba0ea6329":{"article":"TNEDS08M.900.S04","material_id":"c2cfb6e9-b484-5401-8b25-9e1efb757724","name":"M.900.S04 Черный шунгитовый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.900.S04.jpg","sha256":"ce1321176d1c386212f3a433e55d7e1397b9bb719153355c27d8a857d6cbd54a","expected_size_bytes":43950},"ccff6e49-b349-5125-b6ae-574243837aa6":{"article":"TNWDS08D.525.F05","material_id":"cd8745f1-f49b-5d9d-85d1-fac767ad7590","name":"D.525.F05 Тис Сочинский ванильный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.525.F05.jpg","sha256":"655eaf2cd3fb92b8206fd499f35a18d370dcbd26208f39f2395bbb300af4079a","expected_size_bytes":19744827},"28de221d-fc79-57cc-b39a-390d8fe6c3b5":{"article":"TNWDS08D.526.F05","material_id":"6ef1cc0d-9ce8-53dd-9ad4-9e120c6ba222","name":"D.526.F05 Тис Сочинский черный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.526.F05.jpg","sha256":"9f5ec4fe7c0baae7172d5e45e7208e090eaa3142c39e31bc7c831ef15fe21534","expected_size_bytes":20865283},"3d01d38f-1e3e-5f9b-8cf4-852819317b26":{"article":"TNWDS08D.527.F05","material_id":"63f56e8d-f21a-57e4-a08f-a561e128c5e1","name":"D.527.F05 Тис Сочинский чайный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.527.F05.jpg","sha256":"82e30027661f6e64934b059d9d9f997917eac709b66769f890450fc8fc3303ed","expected_size_bytes":24124393},"b618c0fb-89f9-5be6-8329-102e2c640092":{"article":"TNWDS08F.434.F03","material_id":"993b823d-c932-5704-95a3-6c9ffaf8d39a","name":"F.434.F03 Цемент Вятский туманный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.434.F03.jpg","sha256":"011827e0ae7d791ffcadaa5fe99c8035e7448b9c063f724467640cc39a6f0ce7","expected_size_bytes":10188308},"223d1c8e-3c61-576c-9041-64aeeef7ad9c":{"article":"TNWDS08F.436.F03","material_id":"2d7c4021-c33c-592e-a1fd-d8359189a9ed","name":"F.436.F03 Кварцит Челябинский хрустальный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.436.F03.jpg","sha256":"40f3e07a4a9e3c9a8702d00bf874053c1c80eae27b960b6768b5afc171e54a03","expected_size_bytes":12307613},"d4c7ec80-f4e7-5c13-8c04-3b117414e247":{"article":"TNWDS08F.437.F03","material_id":"55106fa8-5a66-5969-a6a1-665d2f1840a2","name":"F.437.F03 Кварцит Челябинский дымчатый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.437.F03.jpg","sha256":"0d20207eb76a35138f8c2e245813fdee42e0e60cf853d82a11c77bffe46c0d84","expected_size_bytes":14856215},"523e4aeb-d316-5249-a4d3-3e108680da2b":{"article":"TNWDS08F.438.F03","material_id":"8fe237e8-812a-5153-9394-5554359e1025","name":"F.438.F03 Песчаник Кемеровский грозовой","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.438.F03.jpg","sha256":"a9d9d19ca80d5d86b3407a56b5d564724e68c9560377bb388fed4c97a86a2735","expected_size_bytes":19030973},"b626f369-4e41-5b7b-a753-8e2ccd51d6e9":{"article":"TNWDS08F.439.F03","material_id":"74bac18d-77fd-58b4-a8ba-c2306c2c7c75","name":"F.439.F03 Песчаник Кемеровский антрацитовый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.439.F03.jpg","sha256":"6c7b79a9b7a1ef894815a7a9abdeddcacbc84121275cfc5ae58841fd8462eb75","expected_size_bytes":12215332},"c2fa90a6-733f-57f8-a22d-41636e497739":{"article":"TNWDS08F.440.F04","material_id":"019e5f6b-9294-53cb-9d2c-f3ad798ec77c","name":"F.440.F04 Береза Карельская пепельная","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.440.F04.jpg","sha256":"dbbe1e1c17dc2c28d05b0f74f89e5413b7793ee1c741fb6e98efd9382970f453","expected_size_bytes":18556770},"359559e6-48ef-57b8-8713-ebbe31e2c97f":{"article":"TNWDS08F.441.F04","material_id":"813026af-b584-5e54-a32a-be5e8f771b2a","name":"F.441.F04 Береза Карельская табачная","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.441.F04.jpg","sha256":"9739d96e1e6c288ed74f3d201bfaf28be71e46d68bd7224e4dd01ec7b07e64aa","expected_size_bytes":20337612},"f1b34137-b1a9-507c-890c-04cba579f970":{"article":"TNWDS08M.102.F05","material_id":"378fd137-f4a5-5462-a430-cc03f9c11deb","name":"M.102.F05 Белый облачный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.102.F05.jpg","sha256":"2fadfb8a5bc28124cb837f08471f8bc7594a522d60333a2a59a50986a8a75e0a","expected_size_bytes":140412},"2d10a21e-23ee-56a6-87bc-d7e54355a834":{"article":"TNWDS08M.102.S04","material_id":"a7ef26f7-0b40-5919-9569-b9e2633a8dc5","name":"M.102.S04 Белый облачный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.102.S04.jpg","sha256":"2fadfb8a5bc28124cb837f08471f8bc7594a522d60333a2a59a50986a8a75e0a","expected_size_bytes":140412},"7115bea3-f3a5-5cef-85a7-c08a64757864":{"article":"TNWDS08M.207.F05","material_id":"246aaf2c-418d-527d-a03c-2256bf818d56","name":"M.207.F05 Синий Байкальский","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.207.F05.jpg","sha256":"6c89b2c54787e41731c48ee4dc8ea7c9e5c685ef6baf4134c19ac896b519d58d","expected_size_bytes":624002},"7c6c1fd9-bb39-5b94-a464-7c3264741a1f":{"article":"TNWDS08M.207.S04","material_id":"f778b603-3207-5a43-b0c0-ad76bc25b7cf","name":"M.207.S04 Синий Байкальский","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.207.S04.jpg","sha256":"6c89b2c54787e41731c48ee4dc8ea7c9e5c685ef6baf4134c19ac896b519d58d","expected_size_bytes":624002},"f8b6f5b3-c070-5475-8cbb-02b441d556ed":{"article":"TNWDS08M.326.S04","material_id":"071accd9-0906-5a6d-b847-6e76392f3ee3","name":"M.326.S04 Бежевый кашемировый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.326.S04.jpg","sha256":"f6f9c0038ec45c27e3ba969bd6219fbc49ca8688e38f11a76ea1ab65b6dfded7","expected_size_bytes":34855},"a7f4a0f2-c87e-5538-a8e0-c290daae5d27":{"article":"TNWDS08M.327.F05","material_id":"982d1c5d-fd08-51b8-8752-5ab942914ea0","name":"M.327.F05 Бежевый грозовой","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.327.F05.jpg","sha256":"bdf013d9433b44818c0881cf6db950d06e02fdc7530cabbf9d8f93196063b690","expected_size_bytes":34855},"1eb4c378-8612-5326-abc8-0af79df859b4":{"article":"TNWDS08M.328.F04","material_id":"e8ee58db-a1e3-5b5b-9eb0-1141bf80674d","name":"M.328.F04 Бежевый льняной","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.328.F04.jpg","sha256":"41096151d549acd0ef17a92bb8b74df55fc52e970870ee43a4ec9741e327883e","expected_size_bytes":34853},"96336a9f-fe00-5473-b7e5-c1eb6bb66a4a":{"article":"TNWDS08M.328.F05","material_id":"a1b12790-230a-5fe8-9e93-91855f4f5a72","name":"M.328.F05 Бежевый льняной","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.328.F05.jpg","sha256":"41096151d549acd0ef17a92bb8b74df55fc52e970870ee43a4ec9741e327883e","expected_size_bytes":34853},"cbeb0d30-1691-5125-ae61-965e6cba9c53":{"article":"TNWDS08M.418.S04","material_id":"34f564b4-2381-5e0c-988e-248ed1852f71","name":"M.418.S04 Серый туманный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.418.S04.jpg","sha256":"619e23749096b60af822c828c7e1e7fb318f853d64183f9d7ba7de4edbf1fb02","expected_size_bytes":34851},"3379fbae-510d-585a-addd-8c507f4b2ccc":{"article":"TNWDS08M.421.F04","material_id":"6c3d2f90-c749-535a-9652-5b14c831208b","name":"M.421.F04 Серый доломитовый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.421.F04.jpg","sha256":"cedd20c45c6f43a7a691d048235a27ff56fd4086bf453facc5530c86c52c8772","expected_size_bytes":34851},"b7517aa1-10ee-5cb3-88cd-7322b196f0b8":{"article":"TNWDS08M.421.F05","material_id":"a1d04f8c-68ee-5e42-b020-40981ec4ca2f","name":"M.421.F05 Серый доломитовый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.421.F05.jpg","sha256":"cedd20c45c6f43a7a691d048235a27ff56fd4086bf453facc5530c86c52c8772","expected_size_bytes":34851},"e393ac19-f28e-5b8d-b19d-6e3a84cadfd2":{"article":"TNWDS08M.429.F05","material_id":"e90fe46d-f854-5dae-ab03-5dcf72a6057a","name":"M.429.F05 Серый кварцевый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.429.F05.jpg","sha256":"31db5e8489ab5009e7700728ef6cce8c3fa35b915afea265f2331ed10f9dcf7c","expected_size_bytes":34853},"71014537-3749-59a7-a5b4-e48a8caa8bfc":{"article":"TNWDS08M.431.F05","material_id":"b527ad86-c517-5ba3-9db0-5515d407690c","name":"M.431.F05 Бежевый древесный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.431.F05.jpg","sha256":"ebf364ddd198853b6920e1eb9fbcfdc3b8c36d0a9d5d78c0940388925ec9cc9f","expected_size_bytes":163437},"598be777-3600-5cf6-86a2-94c2521ae7f3":{"article":"TNWDS08M.431.S04","material_id":"936af146-9517-51d1-b107-143ffac32de8","name":"M.431.S04 Бежевый древесный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.431.S04.jpg","sha256":"ebf364ddd198853b6920e1eb9fbcfdc3b8c36d0a9d5d78c0940388925ec9cc9f","expected_size_bytes":163437},"0f937381-d189-5cc6-92b1-3a6fe55be4aa":{"article":"TNWDS08M.435.F05","material_id":"614f945f-2fa4-5853-bca9-ac626b1faf72","name":"M.435.F05 Серый бетонный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.435.F05.jpg","sha256":"c23e436d9182e54eaca435406e5d89df3af8a9d95d9a2e86b948dd7d9034a3c1","expected_size_bytes":2260},"801cd449-548a-515e-9e5e-5a0b36eae664":{"article":"TNWDS08M.435.S04","material_id":"55ad3683-8f05-59a0-bdf9-75c27d48641d","name":"M.435.S04 Серый бетонный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.435.S04.jpg","sha256":"c23e436d9182e54eaca435406e5d89df3af8a9d95d9a2e86b948dd7d9034a3c1","expected_size_bytes":2260},"6082e081-3a3a-542a-9608-8f9724658a0d":{"article":"TNWDS08M.600.F05","material_id":"81089de4-6a85-5df8-b92b-9e6d0bcdc0bc","name":"M.600.F05 Серый  мостовой","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.600.F05.jpg","sha256":"73431ab49dde9fe1f163facf234244bca7dcda50ffce917b752c2c66f5612d41","expected_size_bytes":34851},"c8c12afc-556f-55ec-b4ce-95708d6c3ec1":{"article":"TNWDS08M.600.S04","material_id":"2b393ff4-4615-5dad-997a-462ab395685d","name":"M.600.S04 Серый  мостовой","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.600.S04.jpg","sha256":"73431ab49dde9fe1f163facf234244bca7dcda50ffce917b752c2c66f5612d41","expected_size_bytes":34851},"2f4a29ac-27b7-50d2-8556-1f461ee1b906":{"article":"TNWDS08M.609.F05","material_id":"392b55c7-15de-534f-a071-f13f0368c8a2","name":"M.609.F05 Зеленый Таежный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.609.F05.jpg","sha256":"ab19316ff0a03b3e8a171a0c5c7e987a11e7bce9f7eb9b0571bc1d16a367bf0f","expected_size_bytes":138218},"11ec9f60-6ce6-58ee-bf61-b6f48b76fac0":{"article":"TNWDS08M.609.S04","material_id":"0924bb27-3fb5-5fda-a174-d655ccd05999","name":"M.609.S04 Зеленый Таежный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.609.S04.jpg","sha256":"ab19316ff0a03b3e8a171a0c5c7e987a11e7bce9f7eb9b0571bc1d16a367bf0f","expected_size_bytes":138218},"2616e427-c832-551f-9e36-ba09b53cabf0":{"article":"TNWDS08M.710.S04","material_id":"dd0733f2-9832-55dc-8677-1bcfbd2fbe89","name":"M.710.S04 Терракотовый степной","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.710.S04.jpg","sha256":"b3e8494c444772feb6501d41205624b02b3b6fa0804e0e13b832b2b91131b449","expected_size_bytes":186661},"520c5183-6d6e-5262-af02-525254c75d78":{"article":"TNWDS08M.711.F05","material_id":"0ad8b434-7efe-5c0e-9957-e800694cfff6","name":"M.711.F05 Охровый красноземный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.711.F05.jpg","sha256":"7840e7a13a9b8c4127304fba9a8fd57f2797101d59ba7fb1955b031cddc52539","expected_size_bytes":66321},"7b450d94-d1c7-52a3-835b-f82f95361218":{"article":"TNWDS08M.711.S04","material_id":"2ac5016d-2209-58df-bae4-3eb43d2ac47b","name":"M.711.S04 Охровый красноземный","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.711.S04.jpg","sha256":"7840e7a13a9b8c4127304fba9a8fd57f2797101d59ba7fb1955b031cddc52539","expected_size_bytes":66321},"f864fd43-3874-5add-b0e8-3cc6bf8fbbe6":{"article":"TNWDS08M.900.F05","material_id":"3d8f0dc8-82ff-5d36-aec8-62750e0e4312","name":"M.900.F05 Черный шунгитовый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.900.F05.jpg","sha256":"ce1321176d1c386212f3a433e55d7e1397b9bb719153355c27d8a857d6cbd54a","expected_size_bytes":43950},"3e5ad7d6-e253-54e7-b5fd-905f31ff4cd8":{"article":"TNWDS08M.900.S04","material_id":"c3a9ed56-c4b6-5058-a538-72dfa772a1c4","name":"M.900.S04 Черный шунгитовый","thickness":8,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.900.S04.jpg","sha256":"ce1321176d1c386212f3a433e55d7e1397b9bb719153355c27d8a857d6cbd54a","expected_size_bytes":43950},"101e76d9-99fa-5f86-ad21-08157d790432":{"article":"TREDS18D.526.F05","material_id":"5f8d7cc5-cab5-5298-b32d-5fe75cb6dcbf","name":"D.526.F05 Тис Сочинский черный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.526.F05.jpg","sha256":"9f5ec4fe7c0baae7172d5e45e7208e090eaa3142c39e31bc7c831ef15fe21534","expected_size_bytes":20865283},"3a372482-d3c8-544a-b427-21065439c8e7":{"article":"TREDS18D.527.F05","material_id":"cdbf8c6f-ed30-57f4-997e-d99ca54fb218","name":"D.527.F05 Тис Сочинский чайный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.527.F05.jpg","sha256":"82e30027661f6e64934b059d9d9f997917eac709b66769f890450fc8fc3303ed","expected_size_bytes":24124393},"e7e37f46-3579-5e1b-b0b2-2f6f36404938":{"article":"TREDS18F.440.F04","material_id":"b72d6c99-166e-5bb8-93b2-f0d0e5a1598d","name":"F.440.F04 Береза Карельская пепельная","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.440.F04.jpg","sha256":"dbbe1e1c17dc2c28d05b0f74f89e5413b7793ee1c741fb6e98efd9382970f453","expected_size_bytes":18556770},"22561a37-fb11-5591-8c71-09abda239028":{"article":"TREDS18F.441.F04","material_id":"190a3119-3872-543b-81f2-f53623c06740","name":"F.441.F04 Береза Карельская табачная","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.441.F04.jpg","sha256":"9739d96e1e6c288ed74f3d201bfaf28be71e46d68bd7224e4dd01ec7b07e64aa","expected_size_bytes":20337612},"65437bc6-e6ab-5ced-be8d-766c0f9860dc":{"article":"TREDS18M.102.S04","material_id":"b3efd978-fc88-53ef-af82-059a2b00335c","name":"M.102.S04 Белый облачный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.102.S04.jpg","sha256":"2fadfb8a5bc28124cb837f08471f8bc7594a522d60333a2a59a50986a8a75e0a","expected_size_bytes":140412},"dd67e8b8-f144-5b2b-94fb-efb821f64199":{"article":"TREDS18M.207.S04","material_id":"9157239d-556f-5932-98fb-4120a85c0bc5","name":"M.207.S04 Синий Байкальский","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.207.S04.jpg","sha256":"6c89b2c54787e41731c48ee4dc8ea7c9e5c685ef6baf4134c19ac896b519d58d","expected_size_bytes":624002},"7da7fe01-8e4f-5c81-be1b-2e3d92dfc502":{"article":"TREDS18M.326.S04","material_id":"1f8d013b-705c-5b5f-8712-9ac2e0114c68","name":"M.326.S04 Бежевый кашемировый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.326.S04.jpg","sha256":"f6f9c0038ec45c27e3ba969bd6219fbc49ca8688e38f11a76ea1ab65b6dfded7","expected_size_bytes":34855},"af982ec3-f857-5a58-80e3-c35a4bc4b0b1":{"article":"TREDS18M.328.F04","material_id":"330d2488-36ef-55ea-86f9-680bdd2e63bd","name":"M.328.F04 Бежевый льняной","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.328.F04.jpg","sha256":"41096151d549acd0ef17a92bb8b74df55fc52e970870ee43a4ec9741e327883e","expected_size_bytes":34853},"b90d7a14-dc7a-5f1a-8ab5-d723b131be51":{"article":"TREDS18M.418.S04","material_id":"6e1af8b5-a104-54c3-9289-86db2ec81f10","name":"M.418.S04 Серый туманный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.418.S04.jpg","sha256":"619e23749096b60af822c828c7e1e7fb318f853d64183f9d7ba7de4edbf1fb02","expected_size_bytes":34851},"8d0ee6af-c107-5404-870f-2e41b72379a3":{"article":"TREDS18M.421.F04","material_id":"f2eaa863-9955-5783-afe2-ce9c96949031","name":"M.421.F04 Серый доломитовый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.421.F04.jpg","sha256":"cedd20c45c6f43a7a691d048235a27ff56fd4086bf453facc5530c86c52c8772","expected_size_bytes":34851},"e6b86575-1994-5d5e-8dc8-2698cbb3dabb":{"article":"TREDS18M.431.S04","material_id":"5f02772f-b9f1-58b4-a765-6ef8b2316bf5","name":"M.431.S04 Бежевый древесный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.431.S04.jpg","sha256":"ebf364ddd198853b6920e1eb9fbcfdc3b8c36d0a9d5d78c0940388925ec9cc9f","expected_size_bytes":163437},"22231134-6ecc-50e5-8bfc-9b27a9144f92":{"article":"TREDS18M.435.S04","material_id":"d831e8f5-2336-5ade-9914-689e3c698e07","name":"M.435.S04 Серый бетонный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.435.S04.jpg","sha256":"c23e436d9182e54eaca435406e5d89df3af8a9d95d9a2e86b948dd7d9034a3c1","expected_size_bytes":2260},"b30591f7-ee58-5c6f-a4c0-1aaf3977438a":{"article":"TREDS18M.600.S04","material_id":"848e216c-5159-5b4d-9a8c-3cd9f693fb2c","name":"M.600.S04 Серый  мостовой","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.600.S04.jpg","sha256":"73431ab49dde9fe1f163facf234244bca7dcda50ffce917b752c2c66f5612d41","expected_size_bytes":34851},"e5ed3b58-df82-541e-b206-59b5413ea077":{"article":"TREDS18M.604.S04","material_id":"52db2323-56e9-5483-ad22-8b77114cb7eb","name":"M.604.S04 Зеленый еловый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.604.S04.jpg","sha256":"27d6a69b432950b7424a9d79d0d00bef2474abde946ba82afc263b27342e5b75","expected_size_bytes":163437},"0b3c598b-2190-5d06-a400-3d8695476f62":{"article":"TREDS18M.609.S04","material_id":"a7caf2bd-c957-5dd7-82e1-35abad484785","name":"M.609.S04 Зеленый Таежный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.609.S04.jpg","sha256":"ab19316ff0a03b3e8a171a0c5c7e987a11e7bce9f7eb9b0571bc1d16a367bf0f","expected_size_bytes":138218},"0e8483ec-d993-5ceb-8ea9-432a8dcb994b":{"article":"TREDS18M.708.S04","material_id":"33ca3e98-69ac-55d2-9ef1-ac18aa7438d3","name":"M.708.S04 Каштановый чайный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.708.S04.jpg","sha256":"1915c12adb1afccb50274818eb7e27b0039a4e20dbcc107192267906b08210a0","expected_size_bytes":662},"584ac5ab-6bf9-5b0d-95c4-0daf285fdefc":{"article":"TREDS18M.710.S04","material_id":"806e7f03-fcdd-5ef3-b642-541f8bdc84b3","name":"M.710.S04 Терракотовый степной","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.710.S04.jpg","sha256":"b3e8494c444772feb6501d41205624b02b3b6fa0804e0e13b832b2b91131b449","expected_size_bytes":186661},"cacf873f-e8bf-5ef3-9418-6a450d76055e":{"article":"TREDS18M.711.S04","material_id":"ef5cf24f-3486-5c04-a5cb-d71a976f3c74","name":"M.711.S04 Охровый красноземный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.711.S04.jpg","sha256":"7840e7a13a9b8c4127304fba9a8fd57f2797101d59ba7fb1955b031cddc52539","expected_size_bytes":66321},"04311cba-fb93-561b-abb0-c7c15071841a":{"article":"TREDS18M.900.S04","material_id":"0a082220-716b-5b20-ac14-bc83e9b5824f","name":"M.900.S04 Черный шунгитовый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.900.S04.jpg","sha256":"ce1321176d1c386212f3a433e55d7e1397b9bb719153355c27d8a857d6cbd54a","expected_size_bytes":43950},"19e7280f-47cc-5176-879d-646b25882fb7":{"article":"TRWDS18D.526.F05","material_id":"191594f6-ff08-5694-ad5d-2cd24e02b01f","name":"D.526.F05 Тис Сочинский черный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.526.F05.jpg","sha256":"9f5ec4fe7c0baae7172d5e45e7208e090eaa3142c39e31bc7c831ef15fe21534","expected_size_bytes":20865283},"c37841c1-bee9-586c-a22e-b4e36f02bee4":{"article":"TRWDS18D.527.F05","material_id":"eaf30867-a467-5786-a07e-a97ab32dbd3f","name":"D.527.F05 Тис Сочинский чайный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\D.527.F05.jpg","sha256":"82e30027661f6e64934b059d9d9f997917eac709b66769f890450fc8fc3303ed","expected_size_bytes":24124393},"32cab147-4cc6-5bd0-a66e-ee1f287c69e8":{"article":"TRWDS18F.434.F03","material_id":"8ea7dde6-71f2-5a12-b54c-75faa6e4c9b8","name":"F.434.F03 Цемент Вятский туманный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.434.F03.jpg","sha256":"011827e0ae7d791ffcadaa5fe99c8035e7448b9c063f724467640cc39a6f0ce7","expected_size_bytes":10188308},"61b64a37-2465-5541-a9c2-5386517b4e14":{"article":"TRWDS18F.440.F04","material_id":"6709de7e-ec81-5cfa-ab2b-110e4dd7ce1a","name":"F.440.F04 Береза Карельская пепельная","thickness":18,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.440.F04.jpg","sha256":"dbbe1e1c17dc2c28d05b0f74f89e5413b7793ee1c741fb6e98efd9382970f453","expected_size_bytes":18556770},"50bc1f52-832f-5dc3-85e1-001e36478f9a":{"article":"TRWDS18F.441.F04","material_id":"af3746d1-735f-5cd5-94f4-31d0fb2af380","name":"F.441.F04 Береза Карельская табачная","thickness":18,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\F.441.F04.jpg","sha256":"9739d96e1e6c288ed74f3d201bfaf28be71e46d68bd7224e4dd01ec7b07e64aa","expected_size_bytes":20337612},"5b5835f9-2b58-52fd-a806-66e68a8b78bd":{"article":"TRWDS18M.102.F05","material_id":"bf85d9b2-6efe-5f65-82c0-abe657b2f625","name":"M.102.F05 Белый облачный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.102.F05.jpg","sha256":"2fadfb8a5bc28124cb837f08471f8bc7594a522d60333a2a59a50986a8a75e0a","expected_size_bytes":140412},"94d7c956-12bc-5e6e-879c-55c4730f1d83":{"article":"TRWDS18M.102.S04","material_id":"af97997c-46ec-5084-aa3b-d46273670432","name":"M.102.S04 Белый облачный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.102.S04.jpg","sha256":"2fadfb8a5bc28124cb837f08471f8bc7594a522d60333a2a59a50986a8a75e0a","expected_size_bytes":140412},"d8b0ca91-0d2a-550a-8f95-5037576df57d":{"article":"TRWDS18M.207.S04","material_id":"7ce9a64d-d290-56ef-bd69-5d8f4dd5ac66","name":"M.207.S04 Синий Байкальский","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.207.S04.jpg","sha256":"6c89b2c54787e41731c48ee4dc8ea7c9e5c685ef6baf4134c19ac896b519d58d","expected_size_bytes":624002},"8647e7ea-7be8-5abc-8d6e-6578865713d9":{"article":"TRWDS18M.326.S04","material_id":"2ef738f8-6df3-55cf-afc7-34acc9400892","name":"M.326.S04 Бежевый кашемировый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.326.S04.jpg","sha256":"f6f9c0038ec45c27e3ba969bd6219fbc49ca8688e38f11a76ea1ab65b6dfded7","expected_size_bytes":34855},"10db8b02-ae17-556d-9784-deb6eca25541":{"article":"TRWDS18M.328.F04","material_id":"ff386b53-f315-5c79-8f8d-9f6026dd0dfc","name":"M.328.F04 Бежевый льняной","thickness":18,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.328.F04.jpg","sha256":"41096151d549acd0ef17a92bb8b74df55fc52e970870ee43a4ec9741e327883e","expected_size_bytes":34853},"5901d2c2-9f75-588f-a2dd-ace9e88986ae":{"article":"TRWDS18M.418.S04","material_id":"10b60944-b2b3-5fa5-940e-4cc8f8b9e9f8","name":"M.418.S04 Серый туманный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.418.S04.jpg","sha256":"619e23749096b60af822c828c7e1e7fb318f853d64183f9d7ba7de4edbf1fb02","expected_size_bytes":34851},"4f914be4-92e1-5736-8d3f-0801a0db40dd":{"article":"TRWDS18M.421.F04","material_id":"3ef3f47d-3015-5405-b53d-6a49bf97d369","name":"M.421.F04 Серый доломитовый","thickness":18,"length":3060,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.421.F04.jpg","sha256":"cedd20c45c6f43a7a691d048235a27ff56fd4086bf453facc5530c86c52c8772","expected_size_bytes":34851},"c9037f60-c8ed-5688-949d-177476ebd13e":{"article":"TRWDS18M.431.S04","material_id":"ef5ae11e-8430-5d31-a04c-2ec8b7b10b73","name":"M.431.S04 Бежевый древесный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.431.S04.jpg","sha256":"ebf364ddd198853b6920e1eb9fbcfdc3b8c36d0a9d5d78c0940388925ec9cc9f","expected_size_bytes":163437},"0f5e85ea-feb8-5918-8cd1-65525f2e695a":{"article":"TRWDS18M.435.S04","material_id":"81e9d9f4-edad-54b2-a0e5-7b7b31b1efac","name":"M.435.S04 Серый бетонный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.435.S04.jpg","sha256":"c23e436d9182e54eaca435406e5d89df3af8a9d95d9a2e86b948dd7d9034a3c1","expected_size_bytes":2260},"8b5bf094-b1dc-558c-b83f-f7a7275f1da2":{"article":"TRWDS18M.600.S04","material_id":"ed0f2221-280f-5f9c-8670-f86e90e3451c","name":"M.600.S04 Серый  мостовой","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.600.S04.jpg","sha256":"73431ab49dde9fe1f163facf234244bca7dcda50ffce917b752c2c66f5612d41","expected_size_bytes":34851},"3cb9a498-33be-5dc9-92e1-b089ff280ff8":{"article":"TRWDS18M.609.S04","material_id":"6f639930-5be6-5933-a53f-180c58401a1f","name":"M.609.S04 Зеленый Таежный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.609.S04.jpg","sha256":"ab19316ff0a03b3e8a171a0c5c7e987a11e7bce9f7eb9b0571bc1d16a367bf0f","expected_size_bytes":138218},"d52e3b6b-3b67-5739-8c7d-622a6cd01dc5":{"article":"TRWDS18M.710.S04","material_id":"bd55bb2e-44d0-5022-819f-1cfac7a4daef","name":"M.710.S04 Терракотовый степной","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.710.S04.jpg","sha256":"b3e8494c444772feb6501d41205624b02b3b6fa0804e0e13b832b2b91131b449","expected_size_bytes":186661},"b2dbf1dd-01b0-5917-b043-b70a68707678":{"article":"TRWDS18M.711.S04","material_id":"3be63876-8d32-5786-a5f0-ad49655686fc","name":"M.711.S04 Охровый красноземный","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.711.S04.jpg","sha256":"7840e7a13a9b8c4127304fba9a8fd57f2797101d59ba7fb1955b031cddc52539","expected_size_bytes":66321},"f5b4c916-a2f7-5bc9-8cc2-b3b57ab65bbd":{"article":"TRWDS18M.900.S04","material_id":"6945d46f-9cb8-58a9-ba9c-e8aa913fbe60","name":"M.900.S04 Черный шунгитовый","thickness":18,"length":2800,"width":2070,"relative_path":"Пан-Инвест\\Экстраверт\\EXTRAVERT (V-1.1)\\extravert\\M.900.S04.jpg","sha256":"ce1321176d1c386212f3a433e55d7e1397b9bb719153355c27d8a857d6cbd54a","expected_size_bytes":43950},"7ebcae92-e223-572d-a02a-8170fe5081c8":{"article":"U323 PG","material_id":"6d38f9b1-5444-59ff-ae5e-00b036935837","name":"МДФ PerfectSense 18мм Ярко-красный  U323 PG","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U323 PG.jpg","sha256":"d613862a21fc2bd8362e96dec16be5c8f1011d0bfd49dfd7c7f2bc1b66e7bc3f"},"8fa37676-e18a-548b-96d0-f3b18dddc6b0":{"article":"U399 PM","material_id":"90645932-a939-5f53-a298-7bf86de59787","name":"МДФ PerfectSense 18мм Красный гранат  U399 PM","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U399 PM.png","sha256":"621f5d53d249a321cd5c70cf54328fc2a8cf26b41e2c7af86e41fa0756e6e629"},"068b2bbd-72c9-5163-8549-18b61fd72d66":{"article":"U599 PM","material_id":"04d531e0-f772-589c-af4a-ad9a7eecc64a","name":"МДФ PerfectSense 18мм Индиго синий  U599 PM","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U599 PM.png","sha256":"c849b748af4096a005f9c73a3d0557ef4ab5d7c4363d089ab134084e02ea20d3"},"226172ea-67c3-5291-9a87-4552b7ac4448":{"article":"U665 PM","material_id":"42cbf951-0103-50b5-97cf-460238e6ee5e","name":"МДФ PerfectSense 18мм Зелёный камень U665 PM","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U665 PM.png","sha256":"da47d8e90b3905bb43ac13529c6ec6583895e0a3b7b8b05fa8b8bbf381868706"},"b1a7da50-92eb-5eee-8758-bc138e66ab4c":{"article":"U702 PM","material_id":"acd87b02-78c4-58a4-bc2b-024401469751","name":"МДФ PerfectSense 18мм Кашемир серый U702 PM","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U702 PM.png","sha256":"5379c8c85012966a529d88a9e1332821b99819a209cdec203cd851506d221c08"},"4013f602-5264-56e5-aad9-5a3459bc7171":{"article":"U708 PG","material_id":"d3ca8869-572a-54b3-b5db-ebf3499bc89e","name":"МДФ PerfectSense 18мм Светло-серый  U708 PG","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U708 PG.png","sha256":"105721334084430163774c119d9e2825f50559b20dd1b40b28752563e4dbe4ca"},"41bbb85c-1231-5235-9d1b-7801b6c98204":{"article":"U727 PG","material_id":"868772de-7ad9-59d8-82e9-42cfc8fc1551","name":"МДФ PerfectSense 18мм Серый камень  U727 PG","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U727 PG.png","sha256":"2b619256c62820d279b0e86cb6efbab0328ad1c6bd84f7a1d5c56e3e7be0111e"},"744ea7f9-c956-517e-bb64-79b51aa85922":{"article":"U727 PM","material_id":"acbab459-ebd6-5831-90c7-b4f7a3694493","name":"МДФ PerfectSense 18мм Серый камень U727 PM","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U727 PM.jpg","sha256":"a9c621385ced548222541a7a1803440302c566cd076415406ad33f3b4c5be0f8"},"2feba149-1ce3-506c-ab52-8a642a56d493":{"article":"U732 PG","material_id":"91826ea2-45d6-597e-a198-b8693acd3246","name":"МДФ PerfectSense 18мм Серый пыльный  U732 PG","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U732 PG.jpg","sha256":"d680c3da05c14e67c73d31a096318c11fbf1150c1651979974de0bf186c6af2f"},"09533796-3b8c-5bc5-ba8e-472b6a80ffec":{"article":"U767 PM","material_id":"c997820f-32a7-57f0-bc4d-e291a58a4c8a","name":"МДФ PerfectSense 18мм Кубанит серый  U767 PM","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U767 PM.png","sha256":"9bf9feb1d827fe44d6fce1e8c5d789c1d0ec46f9adecc694a382f0f69c7d0c32"},"8f8fb83e-ce2b-577f-918e-cc1d770ecf96":{"article":"U961 PG","material_id":"72bb8089-25d3-5def-a4c3-ef78c589120e","name":"МДФ PerfectSense 18мм Графит чёрный  U961 PG","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U961 PG.jpg","sha256":"c4955e278dd7a64b959e7f7196c89343662b9d20f0389a58f01e6808f7004515"},"658f9d87-5c7e-5c6a-a394-16881527ec34":{"article":"U961 PM","material_id":"e3655005-fe1b-5cac-86a1-141d9bcd380e","name":"МДФ PerfectSense 18мм Графит чёрный  U961 PM","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U961 PM.jpg","sha256":"c4955e278dd7a64b959e7f7196c89343662b9d20f0389a58f01e6808f7004515"},"55467d5a-dd79-517a-a6a6-b10fec0eb9c2":{"article":"U999 PM","material_id":"ac7aabc9-e31d-56ea-b452-661d94e04769","name":"МДФ PerfectSense 18мм Черный  U999 PM","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\U999 PM.jpg","sha256":"9be0860224c53cb06ec81cc529d625a01bba55f2cbc7e6b15fa471a0e8a9a492"},"65341e20-5092-532d-aa2d-555bf5074082":{"article":"VT121","material_id":"e41c67b0-5f86-5100-92f5-18c09b32a3cc","name":"Velvet 18.6 мм VT121 Шёлк","thickness":18.6,"length":2800,"width":1220,"relative_path":"vt121.png","sha256":"d9c488927befa3ce274f17057a2bc2c2264f10e38f7ba29aa87aff6443924789"},"065eff24-14d5-5097-b3e7-fc4eefa7b3b9":{"article":"W1000 PG","material_id":"193af3e5-ce65-5a17-a20d-b05bff81913e","name":"МДФ PerfectSense 18мм Белый премиум  W1000 PG","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\W1000 PG.jpg","sha256":"427fabc058e83ba29a8ccec5e98705370b5f3e148794b908fbb15981eefb8d16"},"d154120f-5428-54eb-8b11-72af3fade802":{"article":"W1100 PM","material_id":"65f16989-bf0b-56f8-ae8e-5506f3c56e6e","name":"МДФ PerfectSense 18мм Белый Альпийский  W1100 PM","thickness":18,"length":2800,"width":2070,"relative_path":"EGGER\\W1100 PM.jpg","sha256":"2506bd57c0ec877fe40ff666f92ca724beea336fa32948ee5b76fbdfa4e77281"},"ce02afc6-569f-5a60-a218-37ffd849018a":{"article":"W960 SM","material_id":"5937b5a6-6e82-5129-b6fb-042926a808bf","name":"МДФ ЭГГЕР 19мм MB ламинированный двусторонний Белый классический W960 SM","thickness":19,"length":2800,"width":2070,"relative_path":"EGGER\\W960 SM.jpg","sha256":"88de29437cfc35307a7a82811161b8622809dc9360bb3f1998dd75fcabf28d9a"},"bce389f8-d457-5d10-a370-0be62396b039":{"article":"537 WML","material_id":"50a0733a-7856-5758-9043-9f47ebe43516","name":"ЛДСП BYSPAN 18мм Кедр Орегон 537 WML","thickness":18,"length":2800,"width":2070,"relative_path":"Bayspan\\Кедр Орегон 537 WML.jpg","sha256":"2f04f0a1c3daa987466b7807708c7b619fba7fafc036b94da30d2fd080ca7c3d","expected_size_bytes":43731}};

const IMPORTER_RELEASE = '9.9.105';
const KITCHEN_LOFT_HINGE_SHA = '1c2066d895b9ab03873381e2da2c96502cc5d01babc5816a2b9b5f37497ee1ed';
const KITCHEN_LOFT_SPRINGS = {"115812":["fba7c93337d06070297e7ccbf078bb207ae79dc5a21393984b676a25525fbaa2","e46d6f47112f0f4d16023c6d459237d397c3451ae9f65f66219ebeb775d57591"],"115813":["f887e2b35d6516578640e073b6d5e64cdbf0460a2773799bc15cd9cfb73f5855","70a28b18e9014a72f55bb27dd1b9ebef2f8f2d61e13ff30a43117b7262180a35"],"115816":["51909baf8e8dd33b58324e61501b340589ba27b5ebcc8fbde8c35576033b8656","9f2aafd6cb376fb1f0e30475c977a6e253717c89d7362c586ee365365c3bf6cb"],"115817":["337fe095cf77797cdcc77c6008eaca9e2f9ee06e839a5f8956e72f3286e61247","f33ed12f8d0a73746f78dafd867afa26a3b0daf6643e7d0ae8ddaacfd933964b"],"115818":["3fe02e814da7fc0d89066800f5207443e76f9f05feea7d88bb693572f1bd120d","9a6848c5d3f77079eb0a62d0ed2f634ea6817716ad35f615735339028f3925a2"],"118034":["a137d50681ae59d155a8d55af9dcd4a6b2f8b1b477cd3b47b29f6ed789a1114f","4ce4f48eac1242cf5ff1c372e68b2122470f17c5faeebed924b959a8141ee4d5"]};
const PROJECT_PATTERN = /\.mf-bazis(?:\s*\(\d+\))?\.json$/i;

function fail(message) {
  UI.dialogs.ErrorBox('Martin Forest\n\n' + message);
  throw new Error(message);
}

function info(message) {
  UI.dialogs.MessageBox('Martin Forest\n\n' + message);
}

function candidateDownloadDirs() {
  const dirs = [], seen = new Set();
  const add = value => {
    if (!value) return;
    const full = path.resolve(value), key = full.toLowerCase();
    if (!seen.has(key)) { dirs.push(full); seen.add(key); }
  };
  if (EXPORT_FOLDER) { add(EXPORT_FOLDER); return dirs; }
  const env = process.env;
  const profile = env.USERPROFILE || (env.HOMEDRIVE && env.HOMEPATH ? env.HOMEDRIVE + env.HOMEPATH : '');
  for (const root of [profile, env.OneDrive, env.OneDriveConsumer, env.OneDriveCommercial]) {
    if (!root) continue;
    add(path.join(root, 'Downloads'));
    add(path.join(root, 'Загрузки'));
  }
  return dirs;
}
function newestProjectFile() {
  const candidates = [];
  for (const dir of candidateDownloadDirs()) {
    let names;
    try { names = fs.readdirSync(dir); } catch (_) { continue; }
    for (const name of names) {
      // Strict suffix excludes .notes-evidence.json, temporary downloads and sidecars.
      if (!PROJECT_PATTERN.test(name)) continue;
      const filename = path.join(dir, name);
      try {
        const stat = fs.statSync(filename);
        if (stat.isFile()) candidates.push({ filename, modified: Number(stat.mtimeMs) || 0 });
      } catch (_) {}
    }
  }
  candidates.sort((a,b) => b.modified - a.modified || a.filename.localeCompare(b.filename));
  return candidates.length ? candidates[0].filename : '';
}
const SUPPORTED_FORMATS = ['martin-forest-bazis-native-v2','martin-forest-bazis-native-v3','martin-forest-bazis-native-v4','martin-forest-bazis-native-v5','martin-forest-bazis-native-v6','martin-forest-bazis-native-v7','martin-forest-bazis-native-v8','martin-forest-bazis-native-v9','martin-forest-bazis-native-v10','martin-forest-bazis-native-v11','martin-forest-bazis-native-v12','martin-forest-bazis-native-v13','martin-forest-bazis-native-v14','martin-forest-bazis-native-v15','martin-forest-bazis-native-v16','martin-forest-bazis-native-v17','martin-forest-bazis-native-v18','martin-forest-bazis-native-v19','martin-forest-bazis-native-v20','martin-forest-bazis-native-v21','martin-forest-bazis-native-v22','martin-forest-bazis-native-v23','martin-forest-bazis-native-v24'];

function validateProjectExport(payload, filename) {
  const update = 'Скачайте импортёр в конструкторе Martin Forest в разделе «Инструменты производства» и замените действующий скрипт в БАЗИС.';
  const file = '\nФайл: ' + filename;
  if (!payload || typeof payload.format !== 'string' || !/^martin-forest-bazis-native-v[1-9]\d*$/.test(payload.format)) {
    throw new Error('Выбран другой тип файла. В конструкторе нажмите «Экспорт проекта в БАЗИС» и откройте полученный .mf-bazis.json.' + file);
  }
  // 9.9.94 Modus machining is provided on the production station only.
  if(payload.items?.some(row=>row.modus_install||row.blank?.edge_grip?.install))
    throw Error('Для этой обработки Modus соберите модель через станцию БАЗИС.');
  const required = payload.minimum_importer;
  // Versions 96–99 are workstation-only Modus releases.
  if(/^9\.9\.9[6-9]$/.test(required)||payload.items?.some(row=>row.modus_pa02||row.modus_partition))
    throw Error('Для стоек и перегородок Modus соберите модель через станцию БАЗИС.');
  if (required != null) {
    const match = typeof required === 'string' && /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(required);
    if (!match) throw new Error('Не удалось прочитать минимальную версию импортёра. Скачайте экспорт проекта повторно.' + file);
    const minimum = [Number(match[1]), Number(match[2]), Number(match[3] || 0)];
    const installed = IMPORTER_RELEASE.split('.').map(Number);
    const firstDifference = minimum.findIndex((part, index) => part !== installed[index]);
    if (firstDifference !== -1 && minimum[firstDifference] > installed[firstDifference]) {
      throw new Error('Для этого проекта нужен импортёр ' + required + ' или новее. Запущена версия ' + IMPORTER_RELEASE + '.\n' + update + file);
    }
  }
  if (!SUPPORTED_FORMATS.includes(payload.format)) {
    throw new Error('Импортёр ' + IMPORTER_RELEASE + ' не поддерживает формат ' + payload.format + '.\n' + update + file);
  }
  if (!Array.isArray(payload.items)) {
    throw new Error('В файле отсутствует список деталей и модулей. Скачайте экспорт проекта повторно.' + file);
  }
  if (!payload.items.length) {
    throw new Error('В экспорте нет деталей и модулей. Проверьте состав проекта в конструкторе и повторите экспорт.' + file);
  }
}

function loadProjectFile() {
  let filename = newestProjectFile();
  const automatic = Boolean(filename);
  if (!filename) filename = UI.dialogs.RunOpenFileDialog({
    extensions: ['json'], initialDir: candidateDownloadDirs()[0] || '',
    title: 'Martin Forest — экспорт в Загрузках не найден; выберите *.mf-bazis.json'
  });
  if (!filename) return null;
  let payload, sourceHash;
  try {
    const before = fs.statSync(filename);
    const bytes=fs.readFileSync(filename);
    payload=JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, ''));
    if(payload.production_release)sourceHash=require('crypto').createHash('sha256').update(bytes).digest('hex');
    const after = fs.statSync(filename);
    if (before.size !== after.size || before.mtimeMs !== after.mtimeMs) {
      throw new Error('Файл изменился во время чтения. Дождитесь завершения загрузки и запустите скрипт ещё раз.');
    }
  } catch (error) {
    // Never silently skip a damaged newest export and import an older project.
    throw new Error('Не удалось прочитать выбранный экспорт:\n' + filename + '\n' + error.message);
  }
  validateProjectExport(payload, filename);
  for (const item of payload.items) {
    if (!item || typeof item !== 'object') throw new Error('Некорректный модуль в JSON.');
    if(['martin-forest-bazis-native-v17','martin-forest-bazis-native-v18','martin-forest-bazis-native-v19','martin-forest-bazis-native-v20','martin-forest-bazis-native-v21','martin-forest-bazis-native-v22','martin-forest-bazis-native-v23','martin-forest-bazis-native-v24'].includes(payload.format)&&item.blank?.edge_grip&&item.blank.edge_code!=='1111')
      throw Error('Для фасада с врезной ручкой требуется ПВХ по четырём торцам.');
  }
  // Older exports identify each generated batten by its cabinet and its panel key.
  // Leave standalone boards, including ones with the same label, in the project.
  const cornerGroups=new Set(payload.items.filter(it=>it.cabinet_block?.id&&
    it.blank_item_id===it.cabinet_block.id+':corner-filler').map(it=>it.cabinet_block.id));
  payload.items=payload.items.filter(it=>{
    const id=it.cabinet_block?.id;
    return !cornerGroups.has(id)||it.blank?.axis!=='back'||
      (it.blank_item_id!==id+':corner-batten-lower'&&it.blank_item_id!==id+':corner-batten-upper');
  });
  return { filename, payload, automatic, sourceHash };
}

function librarySettingsFile() {
  const env = typeof process === 'object' && process.env ? process.env : {};
  const base = env.LOCALAPPDATA || env.APPDATA || (env.USERPROFILE ? path.join(env.USERPROFILE, 'AppData', 'Local') : '');
  return base ? path.join(base, 'MartinForest', 'bazis-import-settings.json') : '';
}
function libraryPathKey(value) {
  const absolute = path.resolve(value);
  return process.platform === 'win32' ? absolute.toLowerCase() : absolute;
}
function uniqueLibraryRoots(values) {
  const roots = new Map();
  for (const value of values) {
    if (typeof value !== 'string' || !value.trim()) continue;
    const key = libraryPathKey(value);
    if (!roots.has(key)) roots.set(key, path.resolve(value));
  }
  return Array.from(roots.values());
}
function savedLibraryRoots() {
  const filename = librarySettingsFile();
  if (!filename) return [];
  try {
    const settings = JSON.parse(fs.readFileSync(filename, 'utf8').replace(/^\uFEFF/, ''));
    return uniqueLibraryRoots([settings.libraryRoot, ...(Array.isArray(settings.libraryRoots) ? settings.libraryRoots : [])]);
  } catch (_) { return []; }
}
function savedLibraryRoot() { return savedLibraryRoots()[0] || ''; }
function rememberLibraryRoot(root, roots = [root]) {
  const filename = librarySettingsFile();
  if (!filename) { console.log('ПАПКА НЕ ЗАПОМНЕНА: недоступна папка настроек пользователя.'); return; }
  const temp = filename + '.' + Date.now() + '-' + Math.random().toString(16).slice(2) + '.tmp';
  try {
    fs.mkdirSync(path.dirname(filename), { recursive: true });
    fs.writeFileSync(temp, JSON.stringify({ version: 2, libraryRoot: root, libraryRoots: uniqueLibraryRoots([root, ...roots]) }, null, 2), { encoding: 'utf8', flag: 'wx' });
    fs.renameSync(temp, filename);
  } catch (error) {
    try { fs.unlinkSync(temp); } catch (_) {}
    console.log('ПАПКА НЕ ЗАПОМНЕНА: ' + error.message + '. Этот импорт продолжится с выбранной папкой.');
  }
}
function readableLibraryDirectory(root) {
  if (!root) return false;
  try { return fs.statSync(root).isDirectory() && Boolean(fs.readdirSync(root)); }
  catch (_) { return false; }
}
function libraryRoot(forceSelection, reason) {
  const saved = savedLibraryRoot();
  const preferred = LIBRARY_ROOT || saved;
  if (!forceSelection && readableLibraryDirectory(preferred)) return path.resolve(preferred);
  if (typeof UI === 'undefined' || !UI.dialogs || typeof UI.dialogs.RunDirectorySelectDialog !== 'function') {
    throw new Error('Недоступно окно выбора папки. Укажите общую папку модулей в LIBRARY_ROOT в начале скрипта.');
  }
  const suggested = preferred || DEFAULT_LIBRARY_ROOT;
  const selected = UI.dialogs.RunDirectorySelectDialog(
    reason || 'Martin Forest — выберите ОБЩУЮ папку модулей; поиск во всех подпапках', suggested);
  if (!selected) return '';
  const root = path.resolve(String(selected));
  if (!readableLibraryDirectory(root)) throw new Error('Папка недоступна для чтения:\n' + root);
  if (!forceSelection) rememberLibraryRoot(root, savedLibraryRoots());
  return root;
}

function normalizeSourceName(filename) {
  const name = path.basename(String(filename || '').replace(/\\/g, '/'));
  const ext = path.extname(name).toLowerCase();
  let stem = name.slice(0, name.length - ext.length);
  // Windows/browser duplicate downloads commonly become "name (1).fr3d"
  // or "name.(1).fr3d". Treat those as the same donor identity.
  stem = stem.replace(/[\s.]*\(\d+\)$/u, '');
  stem = stem.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  return stem + ext;
}

function collectSourceFiles(root) {
  const roots = uniqueLibraryRoots(Array.isArray(root) ? root : [root]);
  const files = [], unreadable = [], stack = roots.slice().reverse(), seen = new Set(), seenFiles = new Set();
  const key = value => process.platform === 'win32' ? String(value).toLowerCase() : String(value);
  while (stack.length) {
    const dir = stack.pop();
    let real;
    try { real = fs.realpathSync(dir); }
    catch (error) { unreadable.push({ path: dir, code: error.code || error.message }); continue; }
    if (seen.has(key(real))) continue;
    seen.add(key(real));
    let names;
    try { names = fs.readdirSync(dir).sort(); }
    catch (error) { unreadable.push({ path: dir, code: error.code || error.message }); continue; }
    for (const name of names) {
      const full = path.join(dir, name);
      try {
        // stat follows Windows junctions and links; realpath/seen prevents cycles.
        const stat = fs.statSync(full);
        if (stat.isDirectory()) { stack.push(full); continue; }
        if (!stat.isFile() || path.extname(name).toLowerCase() !== '.fr3d') continue;
        const fileKey = key(fs.realpathSync(full));
        if (!seenFiles.has(fileKey)) { seenFiles.add(fileKey); files.push(full); }
      } catch (error) { unreadable.push({ path: full, code: error.code || error.message }); }
    }
  }
  return { roots, files, directories: seen.size, truncated: false, unreadable };
}

function sha256File(filename) {
  if (!crypto) return '';
  try {
    const h = crypto.createHash('sha256');
    h.update(fs.readFileSync(filename));
    return h.digest('hex').toLowerCase();
  } catch (_) {
    return '';
  }
}

// Upgrade only two manually verified upper dryer donors.
// The new source still MUST match SHA-256 byte-for-byte. No bypass.
const VERIFIED_UPPER_DRYER_REVISIONS = Object.freeze({
  'bazis.60f79b573cd1': Object.freeze({
    file: 'ВМД1-600. отк P. (Сушка).fr3d',
    previous: '60f79b573cd1ae910e0f5ec2796798e4250e3c2e0a2df0f52372d528dace9005',
    current: '64168cb3b82bd05c533c02bf4d95827feb75ec63ee99163a0fef60b5d97b9d6d'
  }),
  'bazis.1ac4fadd97b7': Object.freeze({
    file: 'ВМД2-600.(Сушка).fr3d',
    previous: '1ac4fadd97b74ebaf1d52e9d37c5d3e8652857c9422032e64dd3d0671911a63b',
    current: '91798c16d11b2f26e2126c9e6064b4deb737eb1d34394db6b815510a12fedba0'
  })
});
function canonicalUpperDonor(item) {
  // The export pins exact bytes. Never replace a donor during import.
  return item;
}
// Same reviewed revision as furniture-core.js / three_d_base.py. Standalone BAZIS script.
const VERIFIED_BASE_REVISION = Object.freeze({
  id: 'bazis.3079d0656398', previous: '7d6feef0bc55a52460670eaa9f738c2e9764edd947d52ca4269053fd5fed6d29',
  current: 'a659d5e7a0da816ef74206ec86c76e09fa3a3c728a7247b80be9bac507b689d2', file: 'НМД2-600.(2).fr3d'
});
function canonicalBaseDonor(item) {
  // The export pins exact bytes. Never replace a donor during import.
  return item;
}
function resolveSourceFile(root, item, scan) {
  if (!item || !item.source_file) return '';
  scan = scan && Array.isArray(scan.files) ? scan : collectSourceFiles(root);
  const files = scan.files, wantedName = normalizeSourceName(item.source_file);
  const candidates = files.filter(file => normalizeSourceName(file) === wantedName);
  const cache = scan.hashes || (scan.hashes = new Map());
  const hash = file => {
    if (!cache.has(file)) {
      const value = sha256File(file);
      cache.set(file, value);
      if (!value) (scan.hashErrors || (scan.hashErrors = [])).push(file);
    }
    return cache.get(file);
  };
  const wantedSha = String(item.source_sha256 || '').trim().toLowerCase();
  if (wantedSha) {
    if (!/^[a-f0-9]{64}$/.test(wantedSha)) throw new Error('Некорректный SHA-256: ' + item.source_file);
    if (!crypto) throw new Error('Недоступна проверка SHA-256. Импорт остановлен.');
    // Prioritize names, then find the exact bytes even after a rename or move.
    const named = new Set(candidates);
    for (const file of candidates) if (hash(file) === wantedSha) return file;
    // The user's kitchen folder is a subtree of #_Фрагменты. The two
    // verified Blum references live in a sibling folder. Never use an
    // export-supplied path, or scan the rest of the drive for a match.
    const sink=item.sink_kit&&SINK_RUNNERS[wantedSha];
    const runner=sink&&sink.code===item.sink_kit?{blumFolder:sink.kind==='rail'?path.join('Направляющие LEGRABOX',sink.folder):sink.folder,file:sink.source}:DIRECT_RUNNERS[wantedSha];
    if(runner?.blumFolder&&item.runner_article===runner.sku){
      for(const folder of scan.roots||[root]){
        let base=path.resolve(folder);
        while(path.dirname(base)!==base&&path.basename(base).toLowerCase()!=='#_фрагменты')base=path.dirname(base);
        if(path.basename(base).toLowerCase()!=='#_фрагменты')continue;
        for(const sub of ['Крепеж_Фурнитура blum','Krepeg_i_furnitura/Крепеж_Фурнитура']){
          const file=path.join(base,sub,'Antarion','LEGRABOX',runner.blumFolder,runner.file);
          if(fs.existsSync(file)&&hash(file)===wantedSha)return file;
        }
      }
    }
    for (const file of files) if (!named.has(file) && hash(file) === wantedSha) return file;
    return '';
  }
  // Legacy exports without a hash must not select a random different donor.
  if (candidates.length > 1) {
    const hashes = candidates.map(hash);
    if (hashes.some(value => !value) || new Set(hashes).size > 1) {
      throw new Error('Найдено несколько разных FR3D с именем ' + item.source_file +
        ', а в экспорте нет SHA-256. Повторно экспортируйте проект с сайта.\n' + candidates.join('\n'));
    }
  }
  return candidates[0] || '';
}

function sourceMismatchMessage(root,item,scan){
  const sameName=scan.files.filter(file=>normalizeSourceName(path.basename(file))===normalizeSourceName(item.source_file));
  let message=item.source_file+' — точный FR3D по SHA-256 не найден'+
    '\nОжидаемый SHA-256: '+(item.source_sha256||'не указан');
  if(sameName.length){
    message+='\nОдноимённые файлы имеют другое содержимое:';
    for(const file of sameName.slice(0,5))message+='\n'+file+'\nФактический SHA-256: '+(scan.hashes?.get(file)||sha256File(file));
  }else message+='\nФайл с таким именем отсутствует в выбранных папках и их подпапках.';
  return message+'\nПривязка модуля сохранена. Автозамена отключена. Добавьте нужную версию FR3D в отдельную подпапку или явно выберите другой модуль на сайте. Существующие FR3D не заменяйте.';
}

function asList(obj) {
  try {
    if (typeof obj.AsList === 'function') return obj.AsList();
  } catch (_) {}
  return obj;
}

function getLocalSize(list) {
  return elasticTransformation.GetObjectLocalSize(list);
}

function axisValue(v, axis) {
  if (axis === 'x') return Number(v.x) || 0;
  if (axis === 'y') return Number(v.y) || 0;
  return Number(v.z) || 0;
}

function setAxisValue(v, axis, value) {
  if (axis === 'x') v.x = value;
  else if (axis === 'y') v.y = value;
  else v.z = value;
}

function detectAxisMap(current, sourceDefault) {
  // role -> axis
  const perms = [
    { width:'x', height:'y', depth:'z' },
    { width:'x', height:'z', depth:'y' },
    { width:'y', height:'x', depth:'z' },
    { width:'y', height:'z', depth:'x' },
    { width:'z', height:'x', depth:'y' },
    { width:'z', height:'y', depth:'x' }
  ];

  const wanted = {
    width: Number(sourceDefault.width) || 0,
    height: Number(sourceDefault.height) || 0,
    depth: Number(sourceDefault.depth) || 0
  };

  let best = null;
  for (const map of perms) {
    const score =
      Math.abs(axisValue(current, map.width)  - wanted.width) +
      Math.abs(axisValue(current, map.height) - wanted.height) +
      Math.abs(axisValue(current, map.depth)  - wanted.depth);

    if (!best || score < best.score) best = { map, score };
  }
  return best;
}

function targetVector(map, target) {
  const out = { x:0, y:0, z:0 };
  setAxisValue(out, map.width,  Number(target.width)  || 0);
  setAxisValue(out, map.height, Number(target.height) || 0);
  setAxisValue(out, map.depth,  Number(target.depth)  || 0);
  return out;
}

const PLACEMENT_TOLERANCE_MM = 0.05;

// Measured from all six exact original upper FR3D files (hash checked before loading):
// frame Z=0..320; overlay back Z=0..3; carcass Z=3..320 (depth 317).
// Unknown hashes retain the strict zero-offset profile. Source files are never changed.
const NATIVE_FRAME_PROFILES = Object.freeze({
  'c5fe428fbf4c168de733fc25b37cccdb06df120ffe16e8449ce58354d974d805': { rearInsetMm: 3 }, // ВМД1-600. отк L. (Сушка).tip-on.fr3d
  '986ddb9b5997f1a304e83f25ee98b05b9e3ce0c95bc43516d8f6d9962799e400': { rearInsetMm: 3 }, // ВМД1-600. отк L. (Сушка).без ручек.fr3d
  '1a8874e856344d3a545246210c51604abc6bfa07b90b5ddb5b61249549394cba': { rearInsetMm: 3 }, // ВМД1-600. отк L. tip-on.fr3d
  '6ef58de6514ad23641880b8e79e21f423833c58449f5c25c911f8842ad3412f7': { rearInsetMm: 3 }, // ВМД1-600. отк L.Без ручек.fr3d
  '48b7a8d9e4bbe3c44479cd411ada9583eb366f8da478ab6ab9ca2e465476e609': { rearInsetMm: 3 }, // ВМД1-600. отк P. (Сушка). без ручек..fr3d
  '09f5f653393afbd4d59ab07f6222852892fa42e957f76904946137497e766607': { rearInsetMm: 3 }, // ВМД1-600. отк P. (Сушка).tip-on.fr3d
  '597377025a028867d73577fb074037c4180777dce3ceefe729cab68470c042d1': { rearInsetMm: 3 }, // ВМД1-600. отк P. tip-on.fr3d
  'a8aa6355acd15bfb41b490bfd14ebe5f472b1ba5e5ef5ce3bb5321bfd0d8f831': { rearInsetMm: 3 }, // ВМД1-600. отк P.Без ручек.fr3d
  '4c416abd988a3a8d99f11768fc51da588bc2477d68a34a0fe849abc273617857': { rearInsetMm: 3 }, // ВМД2-600. tip-on..fr3d
  '76e5a7bf2a65d932848a94ca1b2c17c8be7f74df75a4c0c12cf7cf3b1b54784d': { rearInsetMm: 3 }, // ВМД2-600.(Сушка).tip-on.fr3d
  'c98de01845cf9c395f198b32f2214c26c759f764f663c8d8d9c7b84e865da525': { rearInsetMm: 3 }, // ВМД2-600.(Сушка).без ручек(1).fr3d
  '85f493fc1d177af91734d7a40d7daa105b2c00e08dc4ee7c34d694ed97c456da': { rearInsetMm: 3 }, // ВМД2-600.без ручек(1).fr3d

  // ВМД1-600. отк P. (Сушка).fr3d
  '60f79b573cd1ae910e0f5ec2796798e4250e3c2e0a2df0f52372d528dace9005': { rearInsetMm: 3 },
  // ВМД1-600. отк L. (Сушка).fr3d
  'b89bf98528601e2bc74e52bc19cc6904a20ff90ed6f0785c1d599c7aac4250fd': { rearInsetMm: 3 },
  // ВМД1-600. отк P.fr3d
  '2175c60e84a6eb6eeefa62eaddc611f2180b6a3060a0ea3aa1b5305ffbcc6ed5': { rearInsetMm: 3 },
  // ВМД1-600. отк L.fr3d
  '858266606bc5e6f36a96635c155beb8f86161ce869956a8f961f27406db7ebc2': { rearInsetMm: 3 },
  // ВМД2-600.(Сушка).fr3d
  '1ac4fadd97b74ebaf1d52e9d37c5d3e8652857c9422032e64dd3d0671911a63b': { rearInsetMm: 3 },
  // Approved 2026-10-19 upper dryer replacements; rear overlay remains 3 mm.
  '64168cb3b82bd05c533c02bf4d95827feb75ec63ee99163a0fef60b5d97b9d6d': { rearInsetMm: 3 },
  '91798c16d11b2f26e2126c9e6064b4deb737eb1d34394db6b815510a12fedba0': { rearInsetMm: 3 },
  // Corrected ВМД2-600.(2).fr3d, audited 2026-10-19; old identity remains separate.
  '6c187245284ab1651e01e4ff805f554cbedd5fef67ce5d9dabf67fde30351ae7': { rearInsetMm: 3 },
  // ВМД2-600..fr3d
  '877ba2f68d92a70a6eab2c792300e3fea8cc126ab9fbc8966f36b6f2d52ffad3': { rearInsetMm: 3 }
});

const WALL_SPECIAL_FRAME_PROFILES={"08db1e1e2da4a30fc89ea708c0f5b37da0197beac52de817a93e20fce2bc3d73":{"rearInsetMm":3},"927d73c75156f382dc159f535a7904347292aaac9f4c8f9f973a41b047159d68":{"rearInsetMm":3},"93a91adaa8d5b777a9a7808ae71bb760c048931260ec45615f111a53375cd944":{"rearInsetMm":3},"fb4856b9075084780b2e6e5c5b6a51eca0ba9097a98b603c14cf1209e6280826":{"rearInsetMm":3},"88f382a87df6976406e2fb38f92cd7671294e9661c82cea014228065a5203af1":{"rearInsetMm":3},"793966aa130b425be2a6e4a2e86ec2369663bc67a9676dad43af9ec45ab7010d":{"rearInsetMm":3},"334f54e980a7b121c005485b7b04218b194ed63856ba1e131f32caa3db5a2ec6":{"rearInsetMm":3},"cfcf8f1397fe75a1575521887324c02a1829205dba86259a30e6e0260c15e812":{"rearInsetMm":3},"6ae46fe9b4b940ae52d8e4ba91ff2ab9d75328c5ad48c03383d2bcc1575b57f2":{"rearInsetMm":3},"e1f37ab359356dec40fbc46840d60c8e148cf4fb8900e4b4a6728c982807471b":{"rearInsetMm":3},"89a1ad3dac2c811f37b302cc1b3ccc29cb3e5d908f6b7a74bab23510a2be6633":{"rearInsetMm":3},"b9e90e3116a7941a3872055f428328e35ae5eb531f69d72463b16d4198deb07f":{"rearInsetMm":3},"d64e5f79564252994bad2487cc3ff47995df1b2eae390cccc69595b1bdff4d74":{"rearInsetMm":3},"be976c839ee1b2bda48b44483d6bc996f8740ceb6648fac78519050e89204b11":{"rearInsetMm":3},"ea13e87ee665b32e00f08e910922a1c93f8b863bbc293308ee9d69f63cc69340":{"rearInsetMm":3},"08de7a33f9d4f37d051416bc0ef7fdf0b85413f16d219ae283fe30d8bced3cd5":{"rearInsetMm":3},"749c7ce2df0343f7398597da2ece57230789b0dfb21327877f9c6815b9b0aeac":{"rearInsetMm":3},"c6539e0de3d1342f67ec65a3358811ebc83e4fb538094b7de95f99e05f8dc5bb":{"rearInsetMm":3},"4fabc7072fe1c408cbcbaa97fb0431c8d90d6f0221c301a178f00dad69342249":{"rearInsetMm":3},"74184f6983e5c1d71809292ef0dd07175637a82331e451769c87eed77b0db432":{"rearInsetMm":3},"f73104362e5d101a2322b510894ead55fade00f7e2254531035220bf511c77d1":{"rearInsetMm":3},"1e79fcd6423d708393eba6a5fd7b6ae092f5ff02e69c4988fe4ce7cb99a7a65b":{"rearInsetMm":3},"3c52f76854c64c3d05e4f3b3e4590b93da8dd5065dd1f8ec15174497ea083996":{"rearInsetMm":3},"74586126d685a52eb87dc2e6daa5d26f5add505f72aa42d91c2ff07ab4bcb0a3":{"rearInsetMm":3},"de40b1341506358eebc7a40fabd9013a605c23bda300c27ee2a66fd524a92a26":{"rearInsetMm":3},"6005ad4c2f5e6656f1a08426b6eadd2c90520a3ffb9919cbf389ed733e5f2bb4":{"rearInsetMm":3}};
function nativeFrameProfile(item) {
  return MODERN_FRAME_PROFILES[String(item.source_sha256 || '').toLowerCase()] || WALL_SPECIAL_FRAME_PROFILES[String(item.source_sha256 || '').toLowerCase()] || NATIVE_FRAME_PROFILES[String(item.source_sha256 || '').toLowerCase()] || { rearInsetMm: 0 };
}

function nativeDimensions(dimensions, profile) {
  return { width:Number(dimensions.width), height:Number(dimensions.height),
    depth:Number(dimensions.depth) + profile.rearInsetMm };
}

function sceneFrame(nativeFrame, profile) {
  return {
    min: {x:nativeFrame.min.x, y:nativeFrame.min.y, z:nativeFrame.min.z + profile.rearInsetMm},
    size: {x:nativeFrame.size.x, y:nativeFrame.size.y, z:nativeFrame.size.z - profile.rearInsetMm}
  };
}

function vector(value, label) {
  const out = {};
  for (const axis of ['x', 'y', 'z']) {
    if (!value || !Number.isFinite(Number(value[axis]))) throw new Error('Нет координаты ' + label + '.' + axis);
    out[axis] = Number(value[axis]);
  }
  return out;
}

function readFrame(list) {
  const min = vector(elasticTransformation.GetObjectMinLocalPoint(list), 'frame.min');
  const size = vector(getLocalSize(list), 'frame.size');
  if (size.x <= 0 || size.y <= 0 || size.z <= 0) throw new Error('Некорректная габаритная рамка FR3D');
  return { min, size };
}

function rotateScene(v, degrees) {
  const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return { x: v.x*c - v.z*s, y: v.y, z: v.x*s + v.z*c };
}

function distance(a, b) {
  return Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z);
}

function checkLoftSource(item) {
  const kind=item.kitchen_loft_hardware;
  const side=item.loft_side;
  const hinge=kind==='hinge'&&(item.article==='112602'&&item.source_sha256===KITCHEN_LOFT_HINGE_SHA||
    item.article==='112706'&&item.source_sha256==='940ec2945c654b6451b2fd94f5b96e313e2323b531146eff6fb055a571da2d89'&&
    item.host_blank_id?.endsWith(':mezz-top')&&item.joined_panel_id?.includes(':mezz-door-'));
  const spring=kind==='spring'&&['left','right'].includes(side)&&
    KITCHEN_LOFT_SPRINGS[item.article]?.[side==='left'?0:1]===item.source_sha256;
  if((!hinge&&!spring)||!item.host_blank_id||!item.joined_panel_id||item.host_blank_id===item.joined_panel_id||
     ![0,90,180,270].includes(item.rotation)||item.elastic_resize!==false)
    throw Error('Проверьте фрагмент и монтажную точку подъёмного фасада.');
}

function loftSpringDatum(root,item){
  const zero={x:0,y:0,z:0},screws=[];
  root.SetDefaultTransform();
  function visit(parent){
    const children=asList(parent);
    for(let i=0;i<Number(children.Count||0);i++){
      const part=childAt(children,i);
      if(!part)continue;
      if(/^саморез/i.test(String(part.Name||'')))screws.push(vector(root.ToObject(part.ToGlobal(zero)),'spring screw'));
      else visit(part);
    }
  }
  visit(root);
  if(screws.length!==5)throw Error('БАЗИС не прочитал пять креплений газлифта '+item.article+'.');
  screws.sort((a,b)=>a.y-b.y);
  const [a,b,c,f,g]=screws;
  const base={x:(a.x+b.x+c.x)/3,y:(a.y+b.y+c.y)/3,z:(a.z+b.z+c.z)/3};
  // The side bracket's two lower holes lie on the depth axis, even when
  // BAZIS unwraps a single fastener group and drops its authored turn.
  const span=Math.hypot(b.x-a.x,b.z-a.z);
  if(Math.abs(span-18)>.1||Math.abs(a.y-b.y)>.1||Math.abs(f.y-g.y+25)>.1)
    throw Error('Не совпала схема креплений газлифта '+item.article+'.');
  let dx=(b.x-a.x)/span,dz=(b.z-a.z)/span;
  if((f.x-base.x)*dx+(f.z-base.z)*dz<0){dx=-dx;dz=-dz;}
  const short=item.article==='115817',back=short?20:25;
  return {anchor:{x:base.x+dx*back,y:base.y+(short?160:240),z:base.z+dz*back},
    yaw:-Math.atan2(dx,dz)*180/Math.PI};
}

function placeByFrame(obj, frame, item, log, mountingPoint = null, nativeYaw = 0) {
  const desired = vector(item.position, 'position');
  const angle = Number(item.rotation || 0);
  if (!Number.isFinite(angle)) throw new Error('Некорректный угол поворота');
  // This anchor includes empty installation allowances (corner: left 50 mm),
  // excludes protruding fronts/handles, and preserves floor/upper elevation.
  const anchor = mountingPoint || {
    x: frame.min.x + frame.size.x/2,
    y: frame.min.y,
    z: frame.min.z + frame.size.z/2
  };
  obj.SetDefaultTransform();
  if(nativeYaw)objectTransformation.RotateObject(obj,{x:0,y:1,z:0},nativeYaw,true);
  const fitting=item.wardrobe_fitting&&WARDROBE_FITTING_SOURCES[item.wardrobe_fitting];
  if(fitting?.pitch&&fitting.sha===item.source_sha256)objectTransformation.RotateObject(obj,{x:1,y:0,z:0},fitting.pitch,true);
  const hinge=isPrimeHinge(item),push=isSurfacePush(item);
  const pushRoll=PUSH_ROLL[item.wardrobe_push_mount]??0;
  const sign=item.door_side==='left'?1:-1;
  const blindHinge=CORNER_HINGE_ARTICLES[item.source_sha256];
  const fold=item.hinge_variant==='79T8500'&&!!item.wardrobe_blum_part;
  if(blindHinge){
    if(!['left','right'].includes(item.door_side))throw Error('Не задана сторона фальшпетли.');
    // Face the arm into the cabinet and keep the cup on the moving leaf.
    const axis=sign===1?{x:0,y:1,z:0}:{x:1,y:0,z:0};
    objectTransformation.RotateObject(obj,axis,180,true);
  }else if(item.kitchen_loft_hardware==='hinge'){
    objectTransformation.RotateObject(obj,{x:0,y:1,z:0},90,true);
    objectTransformation.RotateObject(obj,{x:0,y:0,z:1},180,true);
  }else if(hinge){
    if(item.wardrobe_blum_part==='plate')objectTransformation.RotateObject(obj,{x:1,y:0,z:0},-90,true);
    if(!['left','right'].includes(item.door_side))throw Error('Не задана сторона петли.');
    objectTransformation.RotateObject(obj,{x:0,y:1,z:0},fold?-90:90,true);
    objectTransformation.RotateObject(obj,{x:0,y:0,z:1},-sign*90,true);
  }
  if(push){
    objectTransformation.RotateObject(obj,{x:0,y:1,z:0},90,true);
    if(pushRoll)objectTransformation.RotateObject(obj,{x:0,y:0,z:1},pushRoll,true);
  }
  const roll=item.joint_roll_deg??0;
  const catchMount=item.source_sha256===AKS_CATCH_HASH;
  if(catchMount&&(item.joint_part!=='magnet'||item.article!=='38440'||item.elastic_resize!==false||
     item.joint_back_face||![0,180].includes(roll)||
     item.host_blank_id!==item.joined_panel_id+'-rail-'+(roll?'top':'bottom')))
    throw Error('Проверьте щит и брусок магнита AKS 38440.');
  if(item.joint_back_face){
    if(!JOINT_HASHES.has(item.source_sha256)||!['cam','dowel','confirmat'].includes(item.joint_part)||![0,90,-90,180].includes(roll))throw Error('Некорректный крепёж задней стенки.');
    objectTransformation.RotateObject(obj,{x:1,y:0,z:0},90,true);
  }
  if(roll){
    if(!JOINT_HASHES.has(item.source_sha256)||!(catchMount?[180]:item.joint_back_face?[90,-90,180]:[90,-90]).includes(roll))throw Error('Некорректная ориентация крепежа стойки.');
    objectTransformation.RotateObject(obj,{x:0,y:0,z:1},roll,true);
  }
  if (angle) objectTransformation.RotateObject(obj, {x:0, y:1, z:0}, -angle, true);
  // Read the actual transform, so placement is independent of API pivot choice.
  const rotatedAnchor = vector(obj.ToGlobal(anchor), 'rotatedAnchor');
  const origin = vector(obj.ToGlobal({x:0, y:0, z:0}), 'origin');
  setObjectPosition(obj, {
    x: desired.x - (rotatedAnchor.x-origin.x),
    y: desired.y - (rotatedAnchor.y-origin.y),
    z: desired.z - (rotatedAnchor.z-origin.z)
  });
  const actual = vector(obj.ToGlobal(anchor), 'actualAnchor');
  const error = distance(actual, desired);
  if (error > PLACEMENT_TOLERANCE_MM) throw new Error('Ошибка привязки ' + error.toFixed(3) + ' мм');
  const finalOrigin = vector(obj.ToGlobal({x:0,y:0,z:0}), 'finalOrigin');
  for (const unit of [{x:100,y:0,z:0}, {x:0,y:100,z:0}, {x:0,y:0,z:100}]) {
    const measured = vector(obj.ToGlobal(unit), 'basis');
    const v=fold?(item.wardrobe_blum_part==='plate'?{x:sign*unit.z,y:-sign*unit.y,z:unit.x}:{x:sign*unit.y,y:sign*unit.z,z:unit.x}):blindHinge?{x:-sign*unit.x,y:sign*unit.y,z:-unit.z}:item.wardrobe_blum_part==='plate'?{x:sign*unit.z,y:sign*unit.y,z:-unit.x}:hinge?{x:sign*unit.y,y:-sign*unit.z,z:-unit.x}:push?{x:unit.z,y:unit.y,z:-unit.x}:(item.joint_back_face||fitting?.pitch===90)?{x:unit.x,y:-unit.z,z:unit.y}:unit;
    const r=(push?pushRoll:roll)*Math.PI/180;
    const tilted=item.kitchen_loft_hardware==='hinge'?{x:-unit.z,y:-unit.y,z:-unit.x}:
      {x:v.x*Math.cos(r)-v.y*Math.sin(r),y:v.x*Math.sin(r)+v.y*Math.cos(r),z:v.z};
    const expected = rotateScene(tilted, angle-nativeYaw);
    const difference = distance({x:measured.x-finalOrigin.x,y:measured.y-finalOrigin.y,z:measured.z-finalOrigin.z}, expected);
    if (difference > PLACEMENT_TOLERANCE_MM) throw new Error('Поворот БАЗИС не совпал с экспортом: ' + angle + '°');
  }
  log.push('ПОЗИЦИЯ OK ' + item.name + ': центр низа=' + fmtSize(actual) +
    '; поворот сайта=' + angle + '°; ошибка=' + error.toFixed(3) + ' мм' +
    (mountingPoint ? '; центр крепления=' + fmtSize(mountingPoint) : '; min рамки=' + fmtSize(frame.min)));
}

const z1PhysicalParts = new Map();
function globalMinimum(obj) {
  const frame=z1PhysicalParts.get(obj);
  if(frame){
    const mins=frame.map(p=>vector(p.GabMin,'Z1.GabMin'));
    return {x:Math.min(...mins.map(p=>p.x)),y:Math.min(...mins.map(p=>p.y)),z:Math.min(...mins.map(p=>p.z))};
  }
  // GabMin/GabMax are native GLOBAL bounds, including protruding fronts/fittings.
  // GMin/GMax are local bounds and must not be used as global coordinates.
  const min = vector(obj.GabMin, 'GabMin'), max = vector(obj.GabMax, 'GabMax');
  if (['x', 'y', 'z'].some(axis => min[axis] > max[axis]) || distance(min, max) === 0) {
    throw new Error('Некорректный габарит объекта: ' + obj.Name);
  }
  return min;
}

function globalLeftX(obj) { return globalMinimum(obj).x; }

function alignAssemblyX(objects, targetX, log) {
  return alignAssemblyXZ(objects, targetX, null, log);
}

function alignAssemblyXZ(objects, targetX, targetZ, log, furniture = objects) {
  if (!Number.isFinite(targetX)) throw new Error('Некорректная координата левого края сборки');
  if (targetZ !== null && !Number.isFinite(targetZ)) throw new Error('Некорректная координата Z сборки');
  if (!objects.length) return { applied: false, targetX, targetZ, reason: 'Нет загруженных модулей' };
  const probes = [{x:0,y:0,z:0}, {x:100,y:0,z:0}, {x:0,y:100,z:0}, {x:0,y:0,z:100}];
  // Validate every object before moving any; preserve the native transform for rollback.
  const snapshots = objects.map(obj => {
    if (typeof obj.TranslateGCS !== 'function') throw new Error('БАЗИС не предоставил TranslateGCS');
    return { obj, minimum: globalMinimum(obj),
      position: vector({x:obj.PositionX,y:obj.PositionY,z:obj.PositionZ}, 'Position'),
      points: probes.map(p => vector(obj.ToGlobal(p), 'assembly.before')) };
  });
  const anchors = furniture.length ? furniture : objects;
  const anchored = new Set(anchors);
  const anchorSnapshots = snapshots.filter(s => anchored.has(s.obj));
  const beforeX = Math.min(...anchorSnapshots.map(s => s.minimum.x));
  const beforeZ = Math.min(...anchorSnapshots.map(s => s.minimum.z));
  const shiftX = targetX - beforeX, shiftZ = targetZ === null ? 0 : targetZ - beforeZ;
  let afterX, afterZ;
  try {
    for (const s of snapshots) s.obj.TranslateGCS({x:shiftX,y:0,z:shiftZ});
    for (const s of snapshots) {
      for (let i = 0; i < probes.length; i++) {
        const actual = vector(s.obj.ToGlobal(probes[i]), 'assembly.after');
        const expected = {x:s.points[i].x+shiftX,y:s.points[i].y,z:s.points[i].z+shiftZ};
        if (distance(actual, expected) > PLACEMENT_TOLERANCE_MM) {
          throw new Error('Общий сдвиг изменил взаимное положение или поворот: ' + s.obj.Name);
        }
      }
    }
    afterX = Math.min(...anchors.map(globalLeftX));
    afterZ = Math.min(...anchors.map(obj => globalMinimum(obj).z));
    if (targetZ !== null && Math.abs(afterZ-targetZ) > PLACEMENT_TOLERANCE_MM) {
      throw new Error('Габарит сборки Z=' + afterZ.toFixed(3) + ', нужен ' + targetZ);
    }
    if (Math.abs(afterX-targetX) > PLACEMENT_TOLERANCE_MM) {
      throw new Error('Левый край сборки X=' + afterX.toFixed(3) + ', нужен ' + targetX);
    }
  } catch (error) {
    const rollbackErrors = [];
    for (const s of snapshots) {
      try { setObjectPosition(s.obj, s.position); }
      catch (rollbackError) { rollbackErrors.push(String(rollbackError.message || rollbackError)); }
    }
    throw new Error(String(error.message || error) + (rollbackErrors.length
      ? '; ОШИБКА ВОЗВРАТА: ' + rollbackErrors.join('; ') : '; общий сдвиг отменён'));
  }
  log.push('СБОРКА X/Z OK: X=' + afterX.toFixed(3) + '; Z=' + afterZ.toFixed(3) +
    ' мм; общий сдвиг X=' + shiftX.toFixed(3) + '; Z=' + shiftZ.toFixed(3) +
    ' мм; взаимное положение, высоты Y и повороты сохранены.');
  return { applied: true, targetX, targetZ, beforeX, beforeZ, afterX, afterZ, shiftX, shiftZ, objectCount: objects.length };
}


function normalizePanelName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]+/giu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function materialNameForBazis(material) {
  if (!material) return '';
  let name = String(material.name || '').trim();
  const article = String(material.article || '').trim();
  if (!name && !article) return '';
  // Exact names from the user's original M1 catalogue rows 1501 and 1637.
  // BAZIS identity includes the complete name AND a separate article field.
  // Display normalization must not remove the article from the name or collapse
  // the double space in the original 890 PO name.
  const defaults = {
    '71118e45-0ce3-534b-ad68-db1238304f18': {article:'605 PO',name:'ЛДСП BYSPAN 18мм Белый 605 PO'},
    '389a2abc-c6e2-5214-a41b-60054320d0ff': {article:'890 PO',name:'ЛДСП BYSPAN 18мм  Персидский жемчуг 890 PO'}
  };
  const known = defaults[material.variant_id];
  if (known && article === known.article && Number(material.thickness) === 18 &&
      name.replace(/\s+/g,' ') === known.name.replace(/\s+/g,' ')) name = known.name;
  if (article) {
    // An already serialized native full name is idempotent; an article suffix
    // in ordinary catalogue text is part of the name and must be preserved.
    const native = name.split(/\r\n?|\n/);
    if (native.length === 2 && native[1].trim() === article) return native[0] + '\r' + article;
    return (name || article) + '\r' + article;
  }
  return name;
}

function firstMaterial(parts, predicate) {
  for (const part of parts || []) {
    if (!part || part.optical_material || !predicate(part)) continue;
    const material = part && part.material;
    if (material && (material.name || material.article)) return {
      name: material.name || '',
      article: material.article || '',
      variant_id: material.variant_id || '',
      material_id: material.material_id || '',
      thickness: Number(part.thickness) || 0
    };
  }
  return null;
}

const METAL_DRAWER_SOURCES = new Set(["19f2091dd5d9c342d3c7ce05f5032abc1d90cbf85bd8a4aad3929ec0f6dd88e6","67e38305ff8a4e5bf59b3d6d09930e21b798dd51f05b3d4444e5ee9e9f57d9d8","55c7079ffbc34c66d55015769508fc8f9849e47e55dc7b66e1b0ead60a05ec54","3b849cea131f05669af775e849cf31a0ebe0aa6d0cfb0ef009859bf7c316dcdd","c57da518f15764641ada032a8f9b542619a933072ee089d06bbff1b858ba741f","444e228ac466b7a5ea0390579760d84dd4b6d2184bec461ed381b2e93f95e4d4","0cb917bf58fbca1aefc1d437c317d18d9dab531322ecea6bcbd0ba7a8a8c3fde","1b7d55d6cae912141e15c4e83587e8f07d195aa10fc526631410c98fc4f04dfa","82344a8f7a812cc348dbd2a6bbc8382e1ff809fdec69dc8a12486202b25bdc47","7365c51eeff6a6840e000157a2f9736ac081c76c658de02771894f2b94a313a6","28c4a476ffd0cffe407fc20f85167ef4d2643511bad913f2959b5f202edc4846","29655c4686b03d3fd4305763abbda0ff021a34cf1a7969606d8af03511f23fe1","71f55f265ba42ab271c32400f84f1dd5b0228d1ddac310a7f63f1a54ba75cfd0","4340fa69215fccf9f91c85292a959b8f040292042432799b7f501ed7bf69e150","053826e33ec1e10d791eea8ec56b247a4bca1dfe45541269adfdb21843183734","99f651b86d4dc7b965e7682a7e4e7eb57912ff9e604bf93dabe768a7fc8519f3","87237b2461fe1a8338f9a767dbaca75010539cc1f95484c9bdebf33d5b183f79","736c6f9b31fd24519236a4a9b6d5d3bd52985a4133363e6994d99d1efab81185","6c26baab4b7a7bbc1c9b2eecb49112ffd97147ea176f3eb696318bc22b32cf0b","8c1edeae68509bcee986c19f00fa7c5566222e9c9160f0f79b8b83c9ee432f2d","08a67c2cc8b6825cef47ac28eb652f6f93fe241535c6e6ac6743e056f38d693f","8a5a8cbca81fbf5d55ea9dbd3c77542f3ca7b90e15e428fc10e68e997f7fc2c1","627e0250a8e58f5e303fb11c56b4a8b881f53e5b74b5448a11a5dfdc4ce59ba8","8ae53ff1c32875d047c9c7dc6ad08dd5b4f68730294e2d91576c3ad8593e9f31","8001bcb4cbee6ebdea8654ab04c68b5d481115b56eba5b46b2fbdfd5f051b3cf"]);

function materialPalette(item) {
  const construction = item && item.construction;
  const parts = construction && Array.isArray(construction.parts) ? construction.parts : [];
  const assigned = item.material_assignments || {};
  const usable = material => material && (material.name || material.article) ? material : null;
  const body = firstMaterial(parts, p => p && (p.role === 'body' || p.role === 'shelf')) || usable(assigned.body);
  const front = firstMaterial(parts, p => p && p.role === 'front') || usable(assigned.front);
  const hdf = firstMaterial(parts, p => p && p.role === 'back' && Number(p.thickness) <= 6) ||
              firstMaterial(parts, p => p && p.role === 'back') || usable(assigned.hdf);
  const metal = METAL_DRAWER_SOURCES.has(String(item && item.source_sha256 || '').toLowerCase());
  const drawer = firstMaterial(parts, p => {
    if (!p || p.role !== 'drawer' || Number(p.thickness) !== 16) return false;
    if (!metal) return true;
    const m = p.material || {};
    return (m.thickness == null || Number(m.thickness) === 16) &&
      (!m.variant_id || m.variant_id !== ((body && body.variant_id) || item.body_variant_id));
  }) || (metal ? null : body);
  for(const [role,m] of Object.entries({body,front,hdf,drawer})){
    const saved=assigned[role];
    if(m&&!m.auto_edges&&m.variant_id&&m.variant_id===saved?.variant_id&&saved.auto_edges)m.auto_edges=saved.auto_edges;
  }
  return { body, front, hdf, drawer, parts };
}

// Exact source hashes: a filename alone must never enable a new material rule.
const SPLIT_CORNER_SOURCES = new Set([
  'a310afbf587f4de0fbd02874b6c8254021ee9cabca422d87b2b82003511f28ad',
  '7978c3a98bf8e0c40cdf69f9c1b30d93ce600c44db7dccac0280ac31c2306638',
  '4f35b7ae7fa751f63ddd64bcb8e2656f79db697485cfc8a2ef57fc4e07ce7e0d',
  '0843131e63bb2f056bbf7270e9492afdbb34b72cbab7629ac323fbe39bf15e2e',
  '33f5a50f71d39713000977131f07ee44fa09f448c7e76334d0000c1d43a03bc9',
  'b0f0037a933b8ad13dd1dff545729b20b5b70ee03fb350ec6de6ee6d6ef74aaf',
  '73465be5d5658b662a20ca1c4f5dc347a5482d3975ef75765e25471c73368df8',
  '54cffd5bd9708f3063537bcfbb5ed40be192c14a857c142a5aa6972d39963b5c'
]);

function protectedOpticalKind(panelName, panel, item) {
  const n = normalizePanelName(panelName);
  let materialName = '';
  try { materialName = normalizePanelName(panel.MaterialName || panel.Material.MaterialName); } catch (_) {}
  if (/(^| )(стекло|glass)( |$)|(^| )стеклян/.test(n) || /^(стекло|glass)( |$)/.test(materialName)) return 'glass';
  const known = VITRINE_GLASS_SOURCES.has(String(item && item.source_sha256 || '').toLowerCase());
  if (!known) return '';
  if (/(^| )z1( |$)/.test(n)) return 'frame';
  if (n === 'полка') {
    let thickness = Number(panel && panel.Thickness);
    if (!thickness) {
      try { const s = getLocalSize(panel); thickness = Math.min(s.x, s.y, s.z); } catch (_) {}
    }
    if (Math.abs(thickness - 4) < 0.05) return 'glass';
  }
  return '';
}

const texturePathCache = new Map();
const textureMessages = new Set();
function textureLogOnce(key, text, log) {
  if (!textureMessages.has(key)) { textureMessages.add(key); log.push(text); }
}
function verifiedTexturePath(descriptor, log) {
  const id = String(descriptor && descriptor.variant_id || '');
  const record = NATIVE_TEXTURE_BINDINGS[id];
  if (!record) return '';
  for (const key of ['article', 'name', 'material_id']) {
    if (String(descriptor[key] || '').trim() !== String(record[key] || '').trim()) {
      textureLogOnce('identity:' + id, 'ТЕКСТУРА НЕ НАЗНАЧЕНА: идентификатор не совпадает с материалом ' + String(descriptor.article || ''), log);
      return '';
    }
  }
  if (texturePathCache.has(id)) return texturePathCache.get(id);
  let filename = '';
  try {
    if (!crypto) throw new Error('SHA-256 недоступен');
    const root = path.resolve(TEXTURE_ROOT), relative = record.relative_path;
    if (path.isAbsolute(relative) || relative.split(/[\\/]/).includes('..')) throw new Error('некорректный относительный путь');
    filename = path.resolve(root, relative);
    if (!filename.toLowerCase().startsWith((root + path.sep).toLowerCase())) throw new Error('путь вне папки текстур');
    const info = fs.statSync(filename);
    if (!info.isFile()) throw new Error('файл не найден');
    const actual = crypto.createHash('sha256').update(fs.readFileSync(filename)).digest('hex');
    if (record.sha256) {
      if (actual !== record.sha256) throw new Error('файл изменился после проверки');
    } else {
      if (record.provenance !== 'user_confirmed_20261011' || record.relative_path !== String.raw`Bayspan\816 TM.jpg` || info.size !== record.expected_size_bytes)
        throw new Error('не совпадает подтверждённый путь или размер файла');
      textureLogOnce('approved:' + id, 'ТЕКСТУРА ПО ПОДТВЕРЖДЁННОМУ ПУТИ: ' + descriptor.article + ' SHA-256 ' + actual, log);
    }
    textureLogOnce('ok:' + id, 'ТЕКСТУРА: ' + descriptor.article + ' → ' + record.relative_path, log);
  } catch (error) {
    filename = '';
    textureLogOnce('file:' + id, 'ТЕКСТУРА НЕ НАЗНАЧЕНА: ' + descriptor.article + ' — ' + error.message, log);
  }
  texturePathCache.set(id, filename);
  return filename;
}

function setProjectTexture(panel, descriptor, before, log) {
  const filename = verifiedTexturePath(descriptor, log);
  try {
    const material = panel.Material;
    if (!material) throw new Error('Material недоступен');
    if (filename) material.Path = filename;
    else if (before.name !== materialNameForBazis(descriptor) && String(material.Path || '') === before.texture) {
      // SetupObjectMaterial carries identity, not a texture. Do not leave an old
      // donor image on a newly selected material. A newly resolved DB image stays.
      material.Path = '';
      textureLogOnce('missing:' + descriptor.variant_id + ':' + descriptor.article,
        'ТЕКСТУРА: для ' + descriptor.article + ' нет проверенного файла; старая текстура донора снята', log);
    }
  } catch (error) {
    textureLogOnce('api:' + descriptor.article, 'ТЕКСТУРА: ' + descriptor.article + ' — ' + error.message, log);
  }
}

function panelMaterialKind(panelName, panel, item) {
  if (protectedOpticalKind(panelName, panel, item)) return null;
  const n = normalizePanelName(panelName);
  if (item.metal_drawer_materials) {
    if (Number(panel && panel.Thickness) !== 16) return null;
    if (/^(полик|дно)/.test(n)) return 'metalBottom';
    if (/^(задняя|ст задн|з с)/.test(n)||item.sink_kit&&/^фальш/.test(n)) return 'metalRear';
    return null;
  }
  if (METAL_DRAWER_SOURCES.has(String(item && item.source_sha256 || '').toLowerCase())) {
    if (n === 'наполнение aq linebox' && Number(panel && panel.Thickness) < 1) return null;
    if (Number(panel && panel.Thickness) === 16 && /ящик|aq linebox/.test(n)) return 'drawer';
  }
  if (!n) return 'body';
  if (SPLIT_CORNER_SOURCES.has(String(item && item.source_sha256 || '').toLowerCase())) {
    if (n === 'бленда') return 'front';
    if (n === 'вставка' || n === 'фп задняя') return 'body';
    if (n === 'фп') {
      // Both physical panels can be named "ФП". Their in-plane widths are fixed.
      // GetObjectLocalSize accepts TObject3D (including TFurnPanel), not only blocks.
      // https://cdn.bazissoft.ru/documentation/ru/BAZIS-Script_functions.html
      try {
        const size = getLocalSize(panel), width = Math.min(Number(size.x), Number(size.y));
        if (Math.abs(width - 120) < 0.1) return 'front';
        if (Math.abs(width - 458) < 0.1) return 'body';
      } catch (_) {}
      return null;
    }
  }
  // Facades and thin bottoms must be identified before the generic drawer-name rule.
  if (/фасад/.test(n)) return 'front';
  if (Number(panel && panel.Thickness) <= 6 && /дно|днищ|задн|з с|двп|хдф|hdf/.test(n)) return 'hdf';
  // Internal drawer box panels are carcass material by user rule.
  if (/шуф|ящик|боковая напр|фронтальная шуф/.test(n)) return 'body';
  // HDF cabinet backs and drawer bottoms stay their own thin material.
  if (n === 'з с' || /задняя стен|задн стен|двп|хдф|hdf/.test(n)) return 'hdf';
  return 'body';
}

function childAt(list, index) {
  try { const child = list.Objects[index]; if (child) return child; } catch (_) {}
  try { if (typeof list.Objects === 'function') return list.Objects(index); } catch (_) {}
  return null;
}

function walkPanels(obj, callback, seen) {
  if (!obj) return;
  seen = seen || new Set();
  let key = null;
  try { key = obj; if (seen.has(key)) return; seen.add(key); } catch (_) {}
  // Do not swallow material-assignment/readback failures inside a type probe.
  let isPanel = false;
  try { isPanel = objectTypeChecker.ObjectIsPanel(obj); } catch (_) {}
  if (isPanel) callback(obj);
  let list = null;
  try { list = obj.AsList(); } catch (_) {}
  if (!list) return;
  let count = 0;
  try { count = Number(list.Count) || 0; } catch (_) { return; }
  for (let i = 0; i < count; i++) {
    const child = childAt(list, i);
    if (!child) throw new Error('Не прочитан вложенный объект ' + i + ': ' + String(obj.Name || 'блок'));
    if (child && child !== obj) walkPanels(child, callback, seen);
  }
}

function nativeMaterialName(panel) {
  return String(panel.MaterialName || (panel.Material && panel.Material.MaterialName) || '');
}

function sameMaterialName(actual, expected) {
  // BAZIS full material name separates the article with a carriage return.
  const normalize = value => String(value).replace(/\r\n?/g, '\n').split('\n').map(s => s.trim()).join('\n');
  return normalize(actual) === normalize(expected);
}

function assignVerifiedMaterial(panel, material, descriptor, log) {
  const expected = materialNameForBazis(descriptor);
  const thickness = Number(panel.Thickness);
  const before = {name:nativeMaterialName(panel), texture:String(panel.Material && panel.Material.Path || '')};
  materialData.SetupObjectMaterial(panel, material, false);
  if (typeof panel.Build === 'function') panel.Build();
  if (!sameMaterialName(nativeMaterialName(panel), expected)) {
    // Some native objects retain the donor's full name after SetupObjectMaterial.
    // MaterialName is the documented full native name, including its article.
    panel.MaterialName = expected;
    if (typeof panel.Build === 'function') panel.Build();
  }
  if (!sameMaterialName(nativeMaterialName(panel), expected)) {
    throw new Error('Материал не применился: ожидался «' + expected.replace(/\r/g, ' / ') +
      '», прочитан «' + nativeMaterialName(panel).replace(/\r/g, ' / ') + '»');
  }
  if (!Number.isFinite(thickness) || Math.abs(Number(panel.Thickness)-thickness) > 0.01) {
    throw new Error('Изменилась толщина панели при назначении материала');
  }
  setProjectTexture(panel, descriptor, before, log);
  if (typeof panel.Build === 'function') panel.Build();
  if (!sameMaterialName(nativeMaterialName(panel), expected)) throw new Error('Материал изменился после обновления текстуры');
  return { panel, expected, thickness };
}

// Material assignment never changes the list of sides, clipping or gauge.
// Select stock by its actual gauge. The workshop uses a nominal 1 mm trim
// (2 for a 2 mm band) and removes exactly that much before banding.
function millGauge(tape){return Math.abs(Number(tape)-2)<.0001?2:1;}
function setEdgeMilling(edge,tape){
 edge.Thickness=millGauge(tape);
 edge.ClipPanel=true;
 edge.Allowance=millGauge(tape);
}
function millingMatches(edge,expected){
 return edge.ClipPanel===true&&Number(edge.Thickness)===expected&&Number(edge.Allowance)===expected;
}

function assignCatalogueEdges(panel,descriptor,log,blank=null){
 if(!blank?.edge_materials&&(!panel.Butts?.Count||!descriptor?.auto_edges&&!blank?.edge_material))return;
 const covered=new Set();
 const expected=[];
 for(let i=0;i<Number(panel.Butts.Count);i++){
  const edge=panel.Butts.Butts[i],gauge=Number(edge.Thickness);
  const old=String(edge.Material||'').trim();
  if(!blank&&old&&!/^(?:пвх\s+)?(?:в\s+)?цвет\s+(?:корпуса|фасада|детали)(?:[\r\n]|$)/i.test(old))continue;
  const assigned=blank?.opening_tapes?.[Number(edge.ElemIndex)];
  const actual=Number(assigned??blank?.edge_thickness??gauge);
  const side=blank?.contour_sides?.[Number(edge.ElemIndex)];
  const chosen=blank?.edge_materials?.[side];
  const stock=chosen??(assigned?null:blank?.edge_material)??descriptor?.auto_edges?.[actual];
  const width=Number(stock?.width);
  if(chosen&&(!stock.name||!stock.article||Number(stock.thickness)!==actual||!Number.isFinite(width)||
     width<Number(panel.Thickness)||width>200||/[\r\n\0]/.test(stock.name+stock.article)))
   throw Error('Проверьте артикул и размер ПВХ детали «'+panel.Name+'».');
  if(!stock||!stock.name||Number(stock.thickness)!==actual||!Number.isFinite(width)||width<Number(panel.Thickness)||width>200)continue;
  const article=String(stock.article||'').trim();
  if(/[\r\n\0]/.test(stock.name+article))continue;
  const full=materialNameForBazis({name:stock.name,article});
  edge.Material=full;edge.Sign=article||stock.name;edge.Width=width;
  expected.push({index:Number(edge.ElemIndex),full,width,gauge});
  if(chosen)covered.add(side);
 }
 if(blank?.edge_materials?.some((v,i)=>v&&!covered.has(i)))throw Error('Не найден торец для ПВХ детали «'+panel.Name+'».');
 if(!expected.length)return;
 if(typeof panel.Build==='function')panel.Build();
 const saved=Array.from({length:Number(panel.Butts.Count)},(_,i)=>panel.Butts.Butts[i]);
 for(const check of expected){
  const edge=saved.find(e=>Number(e.ElemIndex)===check.index);
  if(!edge||!sameMaterialName(edge.Material,check.full)||Math.abs(Number(edge.Width)-check.width)>.001||
     Math.abs(Number(edge.Thickness)-check.gauge)>.001)throw Error('БАЗИС не сохранил кромку детали «'+panel.Name+'».');
 }
 log.push('КРОМКА OK · '+panel.Name+' · '+expected.map(e=>e.full.replace(/\r/g,' / ')).filter((v,i,a)=>a.indexOf(v)===i).join(', '));
}

function applyProjectMaterials(obj, item, log) {
  const palette = materialPalette(item);
  if (item.metal_drawer_materials) {
    palette.metalBottom = item.metal_drawer_materials.bottom;
    palette.metalRear = item.metal_drawer_materials.rear;
  }
  if (!palette.body && !palette.front && !palette.hdf && !palette.drawer) {
    log.push('ОШИБКА МАТЕРИАЛА: ' + item.name + ' — в JSON нет данных материалов; скачайте новый экспорт после выбора материалов.');
    return [];
  }
  if (METAL_DRAWER_SOURCES.has(String(item && item.source_sha256 || '').toLowerCase()) && !palette.drawer)
    log.push('ЯЩИКИ: материал 16 мм не выбран — материал деталей сохранён из FR3D, корпус 18 мм не подставляется.');

  const cache = new Map(), checks = [];
  const stats = { body:0, front:0, hdf:0, drawer:0, metalBottom:0, metalRear:0, skipped:0 };
  const getMaterial = (kind, thickness) => {
    const descriptor = palette[kind] || (kind === 'front' ? palette.body : null);
    if (!descriptor) return null;
    const fullName = materialNameForBazis(descriptor);
    if (!fullName) return null;
    const t = Number(thickness) || Number(descriptor.thickness) || 18;
    const key = kind + '|' + fullName + '|' + t;
    if (!cache.has(key)) cache.set(key, materialData.CreateMaterialData(fullName, t));
    return cache.get(key);
  };

  walkPanels(obj, panel => {
    const kind = panelMaterialKind(panel.Name, panel, item);
    if (!kind) {
      stats.skipped++;
      log.push('МАТЕРИАЛ СОХРАНЁН ИЗ FR3D: ' + item.name + ' / ' + panel.Name + (protectedOpticalKind(panel.Name, panel, item) ? ' — стекло/профиль защищены' : ' — служебная поверхность или размер ФП не распознан'));
      return;
    }
    try {
      const descriptor = palette[kind] || (kind === 'front' ? palette.body : null);
      if (!descriptor) throw new Error('В экспорте не задан материал: ' + kind + '; материал FR3D сохранён');
      let thickness = Number(panel.Thickness);
      if (!Number.isFinite(thickness) || thickness <= 0) throw new Error('Не прочитана толщина панели');
      if (descriptor.thickness && Math.abs(thickness-descriptor.thickness) > 0.01) {
        throw new Error('Материал ' + descriptor.thickness + ' мм не соответствует детали ' + thickness + ' мм');
      }
      const material = getMaterial(kind, thickness);
      if (!material) throw new Error('БАЗИС не создал параметры материала: ' + materialNameForBazis(descriptor));
      try { historyOperations.RegisterObjectChanging(panel); } catch (_) {}
      checks.push(assignVerifiedMaterial(panel, material, descriptor, log));
      assignCatalogueEdges(panel,descriptor,log,item.blank);
      stats[kind]++;
      log.push('МАТЕРИАЛ OK: ' + item.name + ' / ' + panel.Name + ' → ' +
        nativeMaterialName(panel).replace(/\r/g, ' / ') + '; ' + thickness + ' мм');
    } catch (e) {
      if(item.blank?.edge_materials||item.blank?.openings)throw e;
      stats.skipped++;
      log.push('ОШИБКА МАТЕРИАЛА: ' + item.name + ' / ' + String(panel.Name || 'панель') + ' — ' + e.message);
    }
  });

  log.push(
    'МАТЕРИАЛЫ ' + item.name + ': корпус/шуфляды=' + (stats.body + stats.drawer + stats.metalBottom + stats.metalRear) +
    ', фасады=' + stats.front + ', ЛХДФ=' + stats.hdf +
    (stats.skipped ? ', пропущено=' + stats.skipped : '')
  );
  if (!checks.length && !stats.skipped) log.push('ОШИБКА МАТЕРИАЛА: ' + item.name + ' — панели для назначения не найдены');
  return checks;
}

function setObjectPosition(obj, p) {
  obj.PositionX = p.x;
  obj.PositionY = p.y;
  obj.PositionZ = p.z;
}

function fmtSize(v) {
  return [
    Math.round((Number(v.x)||0) * 10) / 10,
    Math.round((Number(v.y)||0) * 10) / 10,
    Math.round((Number(v.z)||0) * 10) / 10
  ].join(' × ');
}

function fmtMap(map) {
  return 'ширина=' + map.width.toUpperCase() +
         ', высота=' + map.height.toUpperCase() +
         ', глубина=' + map.depth.toUpperCase();
}

// BEGIN GENERATED NATIVE PROFILE REPAIR
const NATIVE_GOLA_PROFILE_COUNTS = {"010a26e7897944becb274ba023100d068e07b2fa29f0d9de6d137f678280ca56":1,"053826e33ec1e10d791eea8ec56b247a4bca1dfe45541269adfdb21843183734":2,"08a67c2cc8b6825cef47ac28eb652f6f93fe241535c6e6ac6743e056f38d693f":2,"0b99b75442f0e176a7664a2e657218918267466f65c3d7dc901f18ab848a6840":1,"0ec91af8c3c52846bc9f52247dbae9b920b707919f64d9e12c390fa8add1b279":1,"133dd94f7a8ded3d6e8215c230b3f160d96215f71cd533830f48f9c00ea9f4e0":1,"16401330c6f3223c3b306b9674c2d4407fae6bb7c3d5e07555a03229d394dd0d":1,"385d2d9982da4e463dd4b41cb0cae613bf52de45b4f90f6b12600484665c9cc7":1,"3a209387ab60dd45d95163e9fe7e8fce8fcb210f0700e811bb08d0ff5ef5d56c":2,"420a726334c830196dd7f4c173321028c570272cd41c21d3b0468a8707dcfe2a":1,"4340fa69215fccf9f91c85292a959b8f040292042432799b7f501ed7bf69e150":2,"43967878ef37d286c4505b34a8f626c9d028ead76325d11a2ddc78d29aa3900e":1,"4cb4a698af61b870d5d2b918b1061c938ac14febbe6feb7430aee18bec11e873":1,"518a05a36607e4a41e8bf5ad801b7508efd542f6833491642fecb5451b1b620e":1,"587ab72c0138d1ee86a3b53dd4b644a7ca4cd23a6b85a8245f4d7d74e8933d34":1,"5b6da09508cab8b28db42bc06882e792bf1e3e2c9fc28a9f913bfe1db4a158e8":1,"5e1075374468e9ae9a7bc40a12288e27ee65fb9d79bbf09bd23fe55852bbae0d":1,"5f3a48e6a7cd394f0727d41f091017e8d8fc9a8394bd241ca37eb1d183c6189a":1,"627e0250a8e58f5e303fb11c56b4a8b881f53e5b74b5448a11a5dfdc4ce59ba8":2,"635a41232720caa3559e9606808b7f02e8e79e26b43b52d37eb22b4fdf648ad4":1,"67176019419dd7af92b6668f3029a2ce533696a296075fa545a362c2d57fc4f8":1,"6bd3b3f56d2eae8cbbcf6d0dd7d3cfa6952b1fd580fa6cb439ec94f4a91b801c":1,"6dd8f5fb6d4a53ba0bf1bac3e2603b8833841f929b8521e6d4e4bf54cf578ef1":1,"71f55f265ba42ab271c32400f84f1dd5b0228d1ddac310a7f63f1a54ba75cfd0":2,"8001bcb4cbee6ebdea8654ab04c68b5d481115b56eba5b46b2fbdfd5f051b3cf":2,"87237b2461fe1a8338f9a767dbaca75010539cc1f95484c9bdebf33d5b183f79":2,"8989e4ff7fb7f625dbe3dbe21a5712b51b80c7101ca9df20e4245cd2725064bc":1,"8c1edeae68509bcee986c19f00fa7c5566222e9c9160f0f79b8b83c9ee432f2d":2,"93e620610628b23a76028d286f7fe06f1d51acb849b0852dff2bfe03cdbdf8ba":1,"94752af0d5ec99a49052bcc3dc067137b0e285c58a482b2b64f812e7a385e08a":1,"95e7a5ce644a8123b46da405f1b5f987cb18819a47e8262759060be7a017a523":1,"96083d50d2c0dc0577d9541ff77a3b1f4c770bcdb9dbc36f0f57f9b0b07268ba":1,"99f651b86d4dc7b965e7682a7e4e7eb57912ff9e604bf93dabe768a7fc8519f3":2,"a342f12e9e533f88a72eed697d502f431c5dd15374143aea0b3ea616973c5816":1,"ad75a27a44d1e40590a515583af3f882f02b9b539a5c4ad5572b63ae594346ed":1,"afefecee12fdf21084dd0cf7f014d83d6e351381825909171da3988aa295f7d6":2,"b09ee8913055cca2aeb868311dc0e142313413e7c58450badb3249eba334ba46":2,"b4067ae2f1d643f3753c671ec12e5393aee9a6ff4df524fd40a89caad8e8961b":1,"cc671e2638f6e56aafe50fc9924aa68ee5aae2dda00c7cd509d165ee8999d4d7":1,"cd3cb599047b549d1c76ecb78fce462d191da06dbd109d994710ae48a1925764":1,"d19041cc3035f8571c6b41d4baee59718acdc8351cf92a4ed77c0dcca085e301":2,"dadbe9a423b7180bec8c4fa8d1535910465e56c53c9477299fec962546a85d5c":1,"dae71f7f74ca28342167090d0f32c02e24a0a8238a88821a9598bf2fe66d57f1":1,"f3ce77e6d36af854f74401b8ce92f414a55ff26fed097f7badb35d7dcb9984a6":1,"f4e24f941d2b3c3d0542e4de2e29ce2b4c8217123360871781495b9ddc6d8c97":1,"fdba1267e8cb92ec71ca5b201f3288a896c4fed1a2381642c68fa387c564d48e":1};
const NATIVE_CHECKED_MOUNT_SOURCES = new Set(["85f493fc1d177af91734d7a40d7daa105b2c00e08dc4ee7c34d694ed97c456da", "c98de01845cf9c395f198b32f2214c26c759f764f663c8d8d9c7b84e865da525"]);
const MODERN_FRAME_PROFILES = {"eaa75708ea97741e3ddd5d666cd847d7ec7f1bb90be58a689110d60e001f5bf4":{"rearInsetMm":0},"5d88b547b2578a08f3cfbd71989232f9ff63c4ceb7ad4ca833d2599fcc01a4f1":{"rearInsetMm":0},"d829fe36853a82b424c7809a899b8723168e5b2d007b70546cd5955d403ed4d1":{"rearInsetMm":0},"e2479a7124d4df2dfdeb231e6decc9c1a9f253654e20d8f49ed6ff5e53a175b0":{"rearInsetMm":0},"e77cbbe127222dbe95e2d460674d4d89187304cd22293d81802984ebecc943c9":{"rearInsetMm":3},"4106b5bf575ab7bac2eb8b6c69150ba0077dd8dd364564abf6f57b769de1b7cb":{"rearInsetMm":0},"8314e2bb4f12d936df02e783abf361d3ca54e731592961421564d7c9bda2dfd3":{"rearInsetMm":0},"9e9eaefb134cd34b5ebb24b7dee066e514eff4816fc420fdff3f4a4e6ec5fb99":{"rearInsetMm":0},"13be92cc007eb67cdcbf6e953395725d3f38531b6db855faa8fa9f1e02071d42":{"rearInsetMm":3},"395e20c5e88a56b8766d99df53738b7508598c305d56f726807f2f7b6fc7543f":{"rearInsetMm":0},"b710e2916a155639a6be080be0362b7656289fd855fa234f2dd9b21982190c07":{"rearInsetMm":0},"40a5c62d740cb04fc4051bbd8b06553de8c5f7a7d440182e080504d81902b2fd":{"rearInsetMm":0},"27d114f89bb11de89589346e7d34b1908859a3f9eb00edcca78edb4314b511ef":{"rearInsetMm":0},"a6e7b20c439ac5afd5f3f8994e597facee14c3f318dc313b67dd8c40e5fa719a":{"rearInsetMm":0},"1c9da3d58e5553ad3a4a34ed2e9e4bc06c9abbabee9a7c78d50f4c0934d41379":{"rearInsetMm":3},"0472c345de27ef3f37d6f173bae0b7cfa8f3751e20f42b7650bf6429098e2406":{"rearInsetMm":0},"1648d7302aea65d2262c806160c676207e30407c7b658589682972e379b3f248":{"rearInsetMm":0},"6cf19ba8cfcded84d2c29016b97732ddfb09bc6e8faf9f8d72cc7a8cb7f97fae":{"rearInsetMm":3},"ddfe93f9c5f8edc28627961a86c5a87f3eaa54e0252fe575ba41069c97541614":{"rearInsetMm":0},"12d946aff0fe21ce83fea7a89670810ac7569bc6e9d3110afaf3ea13e0c673d8":{"rearInsetMm":0},"b404013c68d8e7a9282427937078798948ebc366169fb5a5e4fa66eba1393d5c":{"rearInsetMm":0},"c3e48b093d6f13b6081054f9828437f296c4e173d095c6cb5a4ae465058ee6d2":{"rearInsetMm":0},"e7c374829252d2d571aa0937f25c7e51efa8caad0921da85a794458db65d8abf":{"rearInsetMm":0},"bd8a96e508fda26cd4f2e39027c09b97138a60c42ba8fdcb1536837774c3cdb5":{"rearInsetMm":0},"1cfbbc63863ef6747be66f23dbe577dfc1985bbc47f56cae64b7f8acc006d70f":{"rearInsetMm":0},"40879accbec10ff456ef0b9807462def9948566c900213b14393a9dffdd73458":{"rearInsetMm":3},"910129aab25b6d08f82977f69e069a8d4ee78ae3db5e1cdaf561e199d512f23d":{"rearInsetMm":0},"b4ccc676d845d4c2110a00a35cc03e45a6f9c4232425816e812bc2fc70c0598a":{"rearInsetMm":3},"495073b47071bc1017b4595238e6ea422ffe038acfc76aff7e01837ff0ec0aac":{"rearInsetMm":0},"5b8bef9cadb8bf89d33cc2975fd7c923b3b47e988f847aea8db20061799463cf":{"rearInsetMm":0},"0320bb385eca1dc4e455db67dd5f3b87a97d1dba98effa29c3969c669a4be9f8":{"rearInsetMm":0},"d9ce29ef4d4d5a490ac31e5bb95880ddb5c95aa94ac8588013c53012aeb1cfc8":{"rearInsetMm":3},"c4da467b7a2e264bcbd51a6a8d6ab88f9a61cb6bf1256179f9af25018d0e50de":{"rearInsetMm":0},"f266c6a8361ceb54b776bf412012dc7338cff65d947d98b1cabd265da8d3d473":{"rearInsetMm":0},"d850b6a88a43a250cac7946b07c49bcceebd083b10d7f460a723f0a537f7f339":{"rearInsetMm":0},"af92644e508f62a0869b4138abeee1595191aec5729f7d90d1054d47547e6bc9":{"rearInsetMm":0},"3914c4bd5b98d620c5db0191dfd23a29a1c637c65ac4db743af1b259603f8dc3":{"rearInsetMm":0},"041127997f0dc29900aaf40abdcfae698bc6cd459328bd8d71827c72268cb3a3":{"rearInsetMm":0},"a9213405c80cc2c84fd28822797580bc85c4fbdd79d9d9cb328324148052b143":{"rearInsetMm":0},"6b6efef8ec7483791de3bd0374d273c2976e09704a6089c8177a2d272606ccd6":{"rearInsetMm":3},"be56489d98dec8a468c8604f9d2d52075aebf242a388483ace142a6cb1d3cc40":{"rearInsetMm":3},"67f0a1eea6ec1d4c9e5960dc10b753c8f5b16096eaea08f96f3392ff991218d9":{"rearInsetMm":3},"18458212c7957809672e70e8fbe00820ed03c8eb5037e48a21d884b10f6aae56":{"rearInsetMm":3}};
const NATIVE_MOUNT_ANCHORS = {"08db1e1e2da4a30fc89ea708c0f5b37da0197beac52de817a93e20fce2bc3d73":{"left":2.0,"right":2.0},"08de7a33f9d4f37d051416bc0ef7fdf0b85413f16d219ae283fe30d8bced3cd5":{"left":2.0,"right":2.0},"13be92cc007eb67cdcbf6e953395725d3f38531b6db855faa8fa9f1e02071d42":{"left":2.0,"right":2.0},"1c9da3d58e5553ad3a4a34ed2e9e4bc06c9abbabee9a7c78d50f4c0934d41379":{"left":2.0,"right":2.0},"1e79fcd6423d708393eba6a5fd7b6ae092f5ff02e69c4988fe4ce7cb99a7a65b":{"left":2.0,"right":12.0},"334f54e980a7b121c005485b7b04218b194ed63856ba1e131f32caa3db5a2ec6":{"left":2.0,"right":2.0},"3c52f76854c64c3d05e4f3b3e4590b93da8dd5065dd1f8ec15174497ea083996":{"left":12.0,"right":2.0},"40879accbec10ff456ef0b9807462def9948566c900213b14393a9dffdd73458":{"left":2.0,"right":2.0},"4fabc7072fe1c408cbcbaa97fb0431c8d90d6f0221c301a178f00dad69342249":{"left":12.0,"right":2.0},"6005ad4c2f5e6656f1a08426b6eadd2c90520a3ffb9919cbf389ed733e5f2bb4":{"left":12.0,"right":2.0},"6ae46fe9b4b940ae52d8e4ba91ff2ab9d75328c5ad48c03383d2bcc1575b57f2":{"left":2.0,"right":2.0},"6cf19ba8cfcded84d2c29016b97732ddfb09bc6e8faf9f8d72cc7a8cb7f97fae":{"left":2.0,"right":2.0},"74184f6983e5c1d71809292ef0dd07175637a82331e451769c87eed77b0db432":{"left":12.0,"right":2.0},"74586126d685a52eb87dc2e6daa5d26f5add505f72aa42d91c2ff07ab4bcb0a3":{"left":2.0,"right":12.0},"749c7ce2df0343f7398597da2ece57230789b0dfb21327877f9c6815b9b0aeac":{"left":2.0,"right":2.0},"793966aa130b425be2a6e4a2e86ec2369663bc67a9676dad43af9ec45ab7010d":{"left":2.0,"right":2.0},"88f382a87df6976406e2fb38f92cd7671294e9661c82cea014228065a5203af1":{"left":2.0,"right":2.0},"89a1ad3dac2c811f37b302cc1b3ccc29cb3e5d908f6b7a74bab23510a2be6633":{"left":2.0,"right":2.0},"927d73c75156f382dc159f535a7904347292aaac9f4c8f9f973a41b047159d68":{"left":2.0,"right":2.0},"93a91adaa8d5b777a9a7808ae71bb760c048931260ec45615f111a53375cd944":{"left":2.0,"right":2.0},"b4ccc676d845d4c2110a00a35cc03e45a6f9c4232425816e812bc2fc70c0598a":{"left":2.0,"right":2.0},"b9e90e3116a7941a3872055f428328e35ae5eb531f69d72463b16d4198deb07f":{"left":2.0,"right":2.0},"be976c839ee1b2bda48b44483d6bc996f8740ceb6648fac78519050e89204b11":{"left":2.0,"right":2.0},"c6539e0de3d1342f67ec65a3358811ebc83e4fb538094b7de95f99e05f8dc5bb":{"left":2.0,"right":2.0},"cfcf8f1397fe75a1575521887324c02a1829205dba86259a30e6e0260c15e812":{"left":2.0,"right":2.0},"d64e5f79564252994bad2487cc3ff47995df1b2eae390cccc69595b1bdff4d74":{"left":2.0,"right":2.0},"d9ce29ef4d4d5a490ac31e5bb95880ddb5c95aa94ac8588013c53012aeb1cfc8":{"left":2.0,"right":2.0},"de40b1341506358eebc7a40fabd9013a605c23bda300c27ee2a66fd524a92a26":{"left":2.0,"right":12.0},"e1f37ab359356dec40fbc46840d60c8e148cf4fb8900e4b4a6728c982807471b":{"left":2.0,"right":2.0},"e77cbbe127222dbe95e2d460674d4d89187304cd22293d81802984ebecc943c9":{"left":2.0,"right":2.0},"ea13e87ee665b32e00f08e910922a1c93f8b863bbc293308ee9d69f63cc69340":{"left":2.0,"right":2.0},"f73104362e5d101a2322b510894ead55fade00f7e2254531035220bf511c77d1":{"left":2.0,"right":12.0},"fb4856b9075084780b2e6e5c5b6a51eca0ba9097a98b603c14cf1209e6280826":{"left":2.0,"right":2.0}};
// Included in the single-file native importer; no external dependency in BAZIS.
// Profile thickness is signed extrusion length, NOT board/material thickness.
// API: https://cdn.bazissoft.ru/documentation/ru/BAZIS-Script_functions.html
function profilePoint(root, obj, p) {
  return vector(root.ToObject(obj.ToGlobal(p)), 'profile.point');
}

function profilePose(root, obj) {
  const origin = profilePoint(root, obj, {x:0,y:0,z:0});
  const basis = ['x','y','z'].map(axis => {
    const p = profilePoint(root, obj, {x:axis==='x'?1:0,y:axis==='y'?1:0,z:axis==='z'?1:0});
    return {x:p.x-origin.x,y:p.y-origin.y,z:p.z-origin.z};
  });
  const length = Number(obj.Thickness);
  if (!Number.isFinite(length) || Math.abs(length) < .01) throw new Error('Не прочитана длина профиля ' + obj.Name);
  if (Math.abs(Math.abs(basis[2].x)-1) > .00001 || Math.abs(basis[2].y)+Math.abs(basis[2].z) > .00001)
    throw new Error('Ось профиля не совпадает с шириной шкафа: ' + obj.Name);
  return {origin, basis, length};
}

function profileAt(root, indices, names) {
  let obj = root;
  for (let n=0; n<indices.length; n++) {
    obj = childAt(asList(obj), indices[n]);
    if (!obj || String(obj.Name) !== names[n]) throw new Error('Структура профиля изменилась: ' + names.join(' / '));
  }
  if (!objectTypeChecker.ObjectIsExtrusionBody(obj)) throw new Error('Вместо профиля получен другой объект');
  return obj;
}

function snapshotNativeProfiles(root, item, before, target) {
  const sha = String(item.source_sha256 || '').toLowerCase();
  const golaCount = NATIVE_GOLA_PROFILE_COUNTS[sha] || 0;
  const mountAnchors = NATIVE_MOUNT_ANCHORS[sha];
  const upper = !!NATIVE_FRAME_PROFILES[sha] || !!mountAnchors;
  if (!golaCount && !upper) return [];
  const result = [], seen = new Set();
  function visit(obj, indices, names) {
    if (!obj || seen.has(obj)) return;
    seen.add(obj);
    const name = String(obj.Name || '');
    const kind = golaCount && /^gola\s+[lc]$/i.test(name.trim()) ? 'gola' :
      upper && name.trim()==='Профиль' && names.some(n=>/^Шина для навесов(?:\s|$)/i.test(n)) ? 'mount' : null;
    if (kind) {
      if (!objectTypeChecker.ObjectIsExtrusionBody(obj)) throw new Error('Недоступно тело профиля: ' + name);
      const pose = profilePose(root, obj), endX = pose.origin.x+pose.basis[2].x*pose.length;
      const lo = Math.min(pose.origin.x,endX), hi = Math.max(pose.origin.x,endX);
      const min = before.min.x, max = min+before.size.x;
      let right = false;
      if (kind==='gola') {
        if (Math.abs(lo-min)>.05 || Math.abs(hi-max)>.05)
          throw new Error('Исходный Gola не совпадает с шириной рамки: ' + name);
      } else {
        // Audited rails stay 50 mm. Corner blind sides have a 12 mm inset;
        // other sides have 2 mm. Retain the source-specific side offsets.
        const leftInset = mountAnchors ? mountAnchors.left : 2;
        const rightInset = mountAnchors ? mountAnchors.right : 2;
        if (Math.abs(Math.abs(pose.length)-50)>.05 ||
            !(Math.abs(lo-min-leftInset)<.05 || Math.abs(max-hi-rightInset)<.05))
          throw new Error('Не распознана привязка короткой монтажной шины');
        right = Math.abs(max-hi-rightInset)<.05;
      }
      const expected = {...pose.origin};
      expected.x += (kind==='gola' ? pose.basis[2].x*pose.length<0 : right) ? target.x-before.size.x : 0;
      if (kind==='mount') expected.y += target.y-before.size.y;
      const length = kind==='gola' ? Math.sign(pose.length)*target.x : pose.length;
      result.push({root, indices, names, kind, pose, anchor:expected, expected:{...expected}, length, before, target, moduleName:item.name});
    }
    let list;
    try { list = obj.AsList(); } catch (_) { return; }
    if (!list) return;
    const count = Number(list.Count);
    if (!Number.isInteger(count) || count<0) throw new Error('Не прочитан состав блока профилей');
    for (let i=0; i<count; i++) {
      const child = childAt(list,i);
      if (!child) throw new Error('Не прочитан объект блока профилей: '+i);
      visit(child, [...indices,i], [...names,String(child.Name || '')]);
    }
  }
  visit(root,[],[]);
  if (result.filter(p=>p.kind==='gola').length !== golaCount)
    throw new Error('Не найдены все исходные профили Gola: ожидается '+golaCount);
  if ((NATIVE_CHECKED_MOUNT_SOURCES.has(sha) || mountAnchors) && result.filter(p=>p.kind==='mount').length!==2)
    throw new Error('Не найдены оба отрезка монтажной шины');
  return result;
}

function verifyNativeProfile(check) {
  const obj = profileAt(check.root,check.indices,check.names), actual = profilePose(check.root,obj);
  if (Math.abs(actual.length-check.length)>.05 || distance(actual.origin,check.expected)>.05 ||
      actual.basis.some((axis,i)=>distance(axis,check.pose.basis[i])>.00001))
    throw new Error('Размер или положение профиля не подтверждены: '+check.names.join(' / '));
  return {moduleName:check.moduleName, name:String(obj.Name), kind:check.kind,
    path:check.names, expectedLength:Math.abs(check.length), actualLength:Math.abs(actual.length),
    signedLength:actual.length, expectedOrigin:check.expected, actualOrigin:actual.origin, verified:true};
}

function repairNativeProfiles(checks, after, log) {
  for (const check of checks) {
    const obj = profileAt(check.root,check.indices,check.names), current = profilePose(check.root,obj);
    if (current.basis.some((axis,i)=>distance(axis,check.pose.basis[i])>.00001))
      throw new Error('При изменении шкафа повернулся профиль: '+obj.Name);
    // Gola Y/Z follow the original native elasticity; only its width is repaired.
    // Mounts keep source offsets from the top and back, independently of nested blocks.
    check.expected={...check.anchor};
    if (check.kind==='gola') { check.expected.y=current.origin.y; check.expected.z=current.origin.z; }
    for (const axis of check.kind==='gola'?['x']:['x','y','z']) check.expected[axis]+=after.min[axis]-check.before.min[axis];
    const changed = Math.abs(current.length-check.length)>.05 || distance(current.origin,check.expected)>.05;
    if (changed) {
      historyOperations.RegisterObjectChanging(obj);
      if (Math.abs(current.length-check.length)>.05) {
        obj.Thickness=check.length;
        obj.Build();
      }
      const now = obj.ToGlobal({x:0,y:0,z:0}), desired = check.root.ToGlobal(check.expected);
      obj.TranslateGCS({x:desired.x-now.x,y:desired.y-now.y,z:desired.z-now.z});
    }
    const result = verifyNativeProfile(check);
    log.push('ПРОФИЛЬ '+(changed?'ИСПРАВЛЕН':'OK')+': '+check.moduleName+' / '+obj.Name+
      ' / '+check.kind+'; длина '+result.actualLength.toFixed(3)+' мм; положение проверено');
  }
}
// END GENERATED NATIVE PROFILE REPAIR

// Preserve the donor's original front/rear settings. Only the two edge columns move.
// The recognized block owns the shoe, screws and clip, so they move together.
function fitKitchenLegs(root, item, frame, log) {
  const data = item.construction;
  if (data?.foot_side_mm == null) return [];
  const edge = frame.size.x / 2 - data.foot_side_mm, legs = data.legs;
  if (!data.kitchen || data.foot_side_mm !== 50 || edge <= 0 || !Array.isArray(legs) || ![4,6].includes(legs.length))
    throw new Error('Проверьте схему крайних опор нижнего шкафа.');
  const found = [], seen = new Set();
  function visit(obj) {
    if (!obj || seen.has(obj)) return;
    seen.add(obj);
    if (/^(1031 Ножка пластиковая\s*,\s*высота (левая )?100 мм\.? клипса ДСП|Опора кухонная_CAMAR, H=100 мм\., (клипса ДСП, )?(левая|правая))$/i.test(String(obj.Name||'').trim())) {
      found.push({obj,p:profilePoint(root,obj,{x:0,y:0,z:0})});
      return;
    }
    const list = asList(obj);
    for (let i=0, n=Number(list?.Count)||0; i<n; i++) visit(childAt(list,i));
  }
  visit(root);
  if (found.length !== legs.length) throw new Error('Не удалось однозначно определить опоры: '+item.name+' ('+found.length+' из '+legs.length+').');
  found.sort((a,b)=>a.p.x-b.p.x);
  const checks = [];
  for (const sign of [-1,1]) {
    const order = (a,b)=>a.p.z-b.p.z;
    const pair = (sign<0?found.slice(0,2):found.slice(-2)).sort(order);
    const targets = legs.filter(leg=>Math.abs(leg.position.x-sign*edge)<.05).sort((a,b)=>a.position.z-b.position.z);
    if (targets.length!==2 || Math.abs(pair[0].p.x-pair[1].p.x)>.05 || pair[1].p.z-pair[0].p.z<60)
      throw new Error('Не подтверждена пара крайних опор: '+item.name);
    for (const [i,{obj,p}] of pair.entries()) {
      const dz = targets[i].depth_shift_mm ?? 0;
      if (dz!==0 && (sign!==1 || frame.size.x>=180 || dz!==(i===0?80:-80) || pair[1].p.z-pair[0].p.z<240))
        throw new Error('Проверьте глубину для смещения опор карго.');
      const expected = {x:frame.min.x+frame.size.x/2+targets[i].position.x,y:p.y,z:p.z+dz};
      checks.push({kitchenLeg:true,root,obj,expected,moduleName:item.name});
    }
  }
  for (const check of checks) {
    const {obj,expected} = check, a = obj.ToGlobal({x:0,y:0,z:0}), b = root.ToGlobal(expected);
    if (distance(a,b)>.001) {
      historyOperations.RegisterObjectChanging(obj);
      obj.TranslateGCS({x:b.x-a.x,y:b.y-a.y,z:b.z-a.z});
    }
    verifyKitchenLeg(check);
  }
  log.push('ОПОРЫ '+item.name+': четыре крайние оси в 50 мм от наружных боковин.');
  return checks;
}

function verifyKitchenLeg({root,obj,expected,moduleName}) {
  const actual = profilePoint(root,obj,{x:0,y:0,z:0});
  if (distance(actual,expected)>.05) throw new Error('Изменилась привязка опоры к боковине: '+moduleName);
  return {moduleName,name:String(obj.Name),kind:'kitchen-leg',expectedOrigin:expected,actualOrigin:actual,verified:true};
}

const BLANK_DONORS={"2d1ab93e53d1691e1db7d058a1001888d3953400a0c6a237a150fa3b3fdd022e": "0000", "832a1af0a6e126a75af5ab54286c3f24892ed6eddc03e60b60612ca39b373a25": "1000", "dcc7cdbb5a0555789ca0955bf35fce22242b6a286c5795a27983e9701644989f": "1010", "a532f5ac5c4a6912e66ce7c9ca43caadf0e7f76a2c1e6ffab208b41511340b10": "1110", "e07c4d7834c384a3bb7a7e5a12e8c88d97ae238ff011a5db9b75e9c0f10aadfb": "1011", "bdd018565b8d860277e5d1dcd6b1312486754f53d67ca63fdc7626f11127a5d3": "1111"};
// Native blank donors are SHA-pinned; their contour axes were read from all six FR3D files.
// Local panel X=width, Y=length; edge bits map to contour elements 1,3,0,2.
function blankVector(v, axis) {
  if(axis==='horizontal')return {x:v.y,y:-v.x,z:v.z};
  if(axis==='front')return {x:v.z,y:v.y,z:-v.x};
  if(axis==='back')return {x:v.y,y:-v.z,z:-v.x};
  return {x:v.x,y:v.y,z:v.z};
}
// The desktop importer is one offline file. The embedded panel-openings geometry
// is compared with the site's source by panel-opening-export.test.mjs.
function approvedOpeningOutline(b,itemId){
// BEGIN panel-openings
const openingTitles={rect:'Прямоугольный вырез',corner:'Г-образный вырез',notch:'П-образный вырез',circle:'Круглое отверстие',oval:'Овальное отверстие',slope:'Скос под углом',round:'Скругление угла',polygon:'Контур по точкам'};
const radiusAllowed=op=>['rect','corner','notch','polygon'].includes(op.kind);
const radiusLimit=op=>op.kind==='polygon'?polygonCorners(op).limit:Math.min(op.w/(op.x===0?1:2),op.h/(op.y===0?1:2));

// Only convex turns of the cutout are internal corners of the remaining board.
// The tangency distance is R tan(turn/2), including on oblique segments.
function polygonCorners(op){
 const vertices=op.vertices;
 if(polygonError(vertices))return {limit:0,corners:[]};
 const n=vertices.length,at=i=>vertices[(i+n)%n];
 const sign=Math.sign(vertices.reduce((sum,[x,y],i)=>sum+x*at(i+1)[1]-y*at(i+1)[0],0));
 const corners=vertices.map(([x,y],i)=>{
  const [a,b]=at(i-1),[c,d]=at(i+1),len=Math.hypot(x-a,y-b),next=Math.hypot(c-x,d-y);
  const u=(x-a)/len,v=(y-b)/len,p=(c-x)/next,q=(d-y)/next;
  const turn=Math.atan2(u*q-v*p,u*p+v*q);
  const factor=turn*sign>0?Math.tan(Math.abs(turn)/2):0;
  return {x,y,u,v,p,q,turn,factor,next};
 });
 let limit=Infinity;
 for(const [i,c] of corners.entries()){
  const total=c.factor+corners[(i+1)%n].factor;
  if(total)limit=Math.min(limit,c.next/total);
  if(!c.factor)continue;
  // Keep the triangle removed at this turn clear of nonincident sides.
  for(const [j,s] of corners.entries()){
   if(i===j||i===(j+1)%n)continue;
   const dx=c.x-s.x,dy=c.y-s.y,t=Math.max(0,Math.min(s.next,dx*s.p+dy*s.q));
   limit=Math.min(limit,Math.hypot(dx-t*s.p,dy-t*s.q)/c.factor);
  }
 }
 return {limit:Math.round(limit*1e8)/1e8,corners};
}
function roundedSegments(op,W,L){
 const {r}=op,{corners,limit}=polygonCorners(op);
 if(!r||r>limit)return [];
 const arcs=corners.map(({x,y,u,v,p,q,turn,factor})=>{
  if(!factor)return [[x,y]];
  const d=factor*r,a=x-u*d,b=y-v*d,side=Math.sign(turn);
  const cx=a-v*side*r,cy=b+u*side*r,start=Math.atan2(b-cy,a-cx);
  const n=Math.max(2,Math.ceil(Math.abs(turn)*16/Math.PI));
  return Array.from({length:n+1},(_,k)=>{
   if(!k)return [a,b];
   if(k===n)return [x+p*d,y+q*d];
   const phi=start+turn*k/n;
   return [cx+Math.cos(phi)*r,cy+Math.sin(phi)*r];
  });
 }).map(row=>row.map(point=>anchored(op,W,L,point)));
 const result=[];
 for(const [i,points] of arcs.entries()){
  if(points.length>1)result.push({id:'A'+(i+1),points});
  const a=points[points.length-1],b=arcs[(i+1)%arcs.length][0];
  if(Math.hypot(b[0]-a[0],b[1]-a[1])>1e-8)result.push({id:'P'+(i+1),points:[a,b]});
 }
 return result;
}
const radiusAt=(op,i,j)=>(op.x===0&&i===Number(op.fromX)||op.y===0&&j===Number(op.fromY))?0:op.r??0;
const anchored=(op,W,L,[x,y])=>[op.fromX?W-op.x-x:op.x+x,op.fromY?L-op.y-y:op.y+y];
function polygonError(points){
 if(!Array.isArray(points)||points.length<3||points.length>24||points.some(p=>!Array.isArray(p)||p.length!==2||
    p.some(v=>!Number.isFinite(v)||v<0||v>3000)))return 'Для контура нужны от 3 до 24 пар координат в миллиметрах.';
 const n=points.length,at=i=>points[i%n];
 const turn=([a,b],[c,d],[x,y])=>Math.sign((c-a)*(y-b)-(d-b)*(x-a));
 const overlaps=(a,b,c,d)=>Math.max(Math.min(a,b),Math.min(c,d))<=Math.min(Math.max(a,b),Math.max(c,d));
 for(let i=0;i<n;i++){
  const a=at(i),b=at(i+1);
  if(!turn(a,b,at(i+2)))return 'Уберите повторяющиеся точки и точки в середине прямых участков.';
  for(let j=i+2;j<n;j++){
   if(i===0&&j===n-1)continue;
   const c=at(j),d=at(j+1);
   if([0,1].every(k=>overlaps(a[k],b[k],c[k],d[k]))&&turn(a,b,c)*turn(a,b,d)<=0&&turn(c,d,a)*turn(c,d,b)<=0)
    return 'Участки контура пересекаются. Измените порядок точек.';
  }
 }
 return '';
}
function tracedOpening(op,points){
 const message=polygonError(points);if(message)throw Error(message);
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
 return {...op,x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y,vertices:points.map(([a,b])=>[a-x,b-y])};
}
function bounds(op,W,L){
 const x=op.fromX?W-op.x-op.w:op.x,y=op.fromY?L-op.y-op.h:op.y;
 return [x,y,x+op.w,y+op.h];
}
// X0/X1 and Y0/Y1 are the low/high sides of the opening in blank coordinates.
// Each radius is a real segment. A circle or oval has one continuous edge.
const openingTape=[0.4,0.8,1,2,3];
function openingSegments(op,W,L){
 const {kind,w,h,r=0}=op;
 if(![op.x,op.y,w,h,r,W,L].every(Number.isFinite)||w<=0||h<=0||r<0||r>radiusLimit(op))return [];
 const [x,y,a,b]=bounds(op,W,L);
 if(kind==='round')return [{id:'round',points:openingPoints(op,W,L).slice(1)}];
 if(kind==='polygon'){
  if(r)return roundedSegments(op,W,L);
  const points=openingPoints(op,W,L);
  return points.map((p,i)=>({id:'P'+(i+1),points:[p,points[(i+1)%points.length]]}));
 }
 if(kind==='slope')return [{id:'slope',points:[[op.fromX?x:a,op.fromY?b:y],[op.fromX?a:x,op.fromY?y:b]]}];
 if(kind==='circle'||kind==='oval'){
  const points=openingPoints(op,W,L);
  return [{id:'loop',points:[...points,points[0]]}];
 }
 const result=[];
 function side(id,start,end){
  const horizontal=id[0]==='Y',atPanelEdge=horizontal?op.y===0:op.x===0;
  if(atPanelEdge&&Number(id[1])===Number(horizontal?op.fromY:op.fromX))return;
  if(Math.hypot(start[0]-end[0],start[1]-end[1])>1e-8)result.push({id,points:[start,end]});
 }
 function corner(id,cx,cy,quarter,r){
  if(!r)return;
  const points=Array.from({length:9},(_,i)=>{
   const t=(quarter+i/8)*Math.PI/2;
   return [cx+r*Math.cos(t),cy+r*Math.sin(t)];
  });
  result.push({id,points});
 }
 const ll=radiusAt(op,0,0),rl=radiusAt(op,1,0),rh=radiusAt(op,1,1),lh=radiusAt(op,0,1);
 side('Y0',[x+ll,y],[a-rl,y]);
 corner('X1Y0',a-rl,y+rl,3,rl);
 side('X1',[a,y+rl],[a,b-rh]);
 corner('X1Y1',a-rh,b-rh,0,rh);
 side('Y1',[a-rh,b],[x+lh,b]);
 corner('X0Y1',x+lh,b-lh,1,lh);
 side('X0',[x,b-lh],[x,y+ll]);
 corner('X0Y0',x+ll,y+ll,2,ll);
 return result;
}

function mirrorOpening(op,axis){
 const copy={...op,['from'+axis]:!op['from'+axis]};
 if(op.bands)copy.bands=Object.fromEntries(Object.entries(op.bands).map(([id,tape])=>
   [id.replace(/([XY])([01])/g,(part,letter,end)=>letter===axis?letter+(1-Number(end)):part),tape]));
 return copy;
}

function nearestOpeningSegment(segments,x,y,limit){
 let best=null;
 for(const {id,points} of segments){
  for(let n=1;n<points.length;n++){
   const [u,v]=points[n-1],dx=points[n][0]-u,dy=points[n][1]-v;
   const t=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)));
   const d=Math.hypot(x-u-t*dx,y-v-t*dy);
   if(d<limit){limit=d;best=id;}
  }
 }
 return best;
}
function openingError(item){
 const cuts=item.blank_cutouts;if(!cuts?.length)return '';
 const rear=item.blank_axis==='back'&&[3,4].includes(item.blank_thickness_mm)&&item.blank_edge_code==='0000'&&
   /:back(?:-grid-[0-5]-[0-5]|-section-[0-3]|-right)?$/.test(item.item_id);
 if(rear&&Array.isArray(cuts)&&cuts.some(c=>c?.bands))return 'Вырезы ХДФ выполняются без кромления.';
 if(!Array.isArray(cuts)||cuts.length>16||!rear&&item.blank_thickness_mm<10||item.blank_front_material||
    item.blank_front_frame||item.blank_shelf&&!item.blank_shelf.startsWith('board/'))
  return 'Можно добавить до 16 вырезов на одной детали из плиты.';
 const W=item.blank_width_mm,L=item.blank_length_mm,used=[];
 if(item.blank_vent){
  const {u,v,diameter}=item.blank_vent,r=diameter/2;used.push([u-r,v-r,u+r,v+r]);
 }
 for(const op of cuts){
  const {kind,x,y,w,h,r=0}=op;
  if(kind==='polygon'){
   const issue=polygonError(op.vertices);if(issue)return issue;
   if([w,h].some((v,i)=>Math.min(...op.vertices.map(p=>p[i]))!==0||Math.abs(Math.max(...op.vertices.map(p=>p[i]))-v)>.00001))
    return 'Габариты не совпадают с точками контура.';
  }else if(op.vertices!=null)return 'Координаты вершин доступны только для контура по точкам.';
  if(op.cutterDiameter!=null&&(!radiusAllowed(op)||!Number.isFinite(op.cutterDiameter)||op.cutterDiameter<=0||op.cutterDiameter>2*r))
   return 'Радиус внутреннего угла должен быть не меньше половины диаметра выбранной фрезы.';
  if(!Object.prototype.hasOwnProperty.call(openingTitles,kind)||typeof op.fromX!=='boolean'||typeof op.fromY!=='boolean'||
     ![x,y,w,h,r,W,L].every(Number.isFinite)||x<0||y<0||w<=0||h<=0||
     (kind==='slope'?w>W||h>L||w===W&&h===L:x+w>=W||y+h>=L)||['circle','round'].includes(kind)&&w!==h||r<0||r>radiusLimit(op)||!radiusAllowed(op)&&r)
   return 'Проверьте габариты, радиус и отступы выреза. Он должен помещаться в детали.';
  const touched=Number(x===0)+Number(y===0);
  if(touched!==(['corner','slope','round'].includes(kind)?2:kind==='notch'?1:0))return 'Проверьте отступы. Для угла и скоса нужны два нулевых отступа, для П-образного выреза — один.';
  if(op.bands!==undefined){
   const valid=new Set(openingSegments(op,W,L).map(s=>s.id));
   if(!op.bands||typeof op.bands!=='object'||Array.isArray(op.bands)||!Object.keys(op.bands).length||
      Object.entries(op.bands).some(([id,tape])=>!valid.has(id)||tape!==0&&!openingTape.includes(tape)))
    return 'Проверьте кромку выреза. Укажите толщину только для существующих участков контура.';
  }
  const [a,b,c,d]=bounds(op,W,L);
  if(used.some(([i,j,k,l])=>a<=k&&c>=i&&b<=l&&d>=j))return 'Зоны вырезов пересекаются. Разнесите их.';
  used.push([a,b,c,d]);
 }
 return '';
}
function openingPoints(op,W,L){
 const [x,y,a,b]=bounds(op,W,L),{w,h,r=0}=op;
 if(op.kind==='polygon'){
  if(r>0&&r<=radiusLimit(op))return roundedSegments(op,W,L).flatMap(s=>s.points.slice(0,-1));
  return (op.vertices??[]).map(p=>anchored(op,W,L,p));
 }
 if(op.kind==='round')return [[0,0],...Array.from({length:17},(_,i)=>{
   const t=i*Math.PI/32;return [w*(1-Math.sin(t)),w*(1-Math.cos(t))];
 })].map(p=>anchored(op,W,L,p));
 if(op.kind==='slope')return [[x,y],[a,y],[a,b],[x,b]].filter(([u,v])=>u===(op.fromX?a:x)||v===(op.fromY?b:y));
 if(op.kind==='circle'||op.kind==='oval')return Array.from({length:48},(_,i)=>{
  const t=i*Math.PI/24;return [x+w*(1+Math.cos(t))/2,y+h*(1+Math.sin(t))/2];
 });
 if(!r)return [[x,y],[a,y],[a,b],[x,b]];
 const arc=(cx,cy,i,r)=>Array.from({length:r?9:1},(_,j)=>{
   const t=(i+j/8)*Math.PI/2;return [cx+r*Math.cos(t),cy+r*Math.sin(t)];
 });
 const ll=radiusAt(op,0,0),rl=radiusAt(op,1,0),rh=radiusAt(op,1,1),lh=radiusAt(op,0,1);
 const loop=[...arc(a-rh,b-rh,0,rh),...arc(x+lh,b-lh,1,lh),...arc(x+ll,y+ll,2,ll),...arc(a-rl,y+rl,3,rl)]
  .filter(([u,v],i,pts)=>!i||Math.hypot(u-pts[i-1][0],v-pts[i-1][1])>1e-8);
 if(Math.hypot(loop[0][0]-loop[loop.length-1][0],loop[0][1]-loop[loop.length-1][1])<1e-8)loop.pop();
 return loop;
}
// END panel-openings
 const W=b.width,L=b.length;
 if(!Array.isArray(b.openings)||!b.openings.length||b.openings_confirmed!==true)
  throw Error('Нет согласования сквозных вырезов.');
 const issue=openingError({item_id:itemId,blank_width_mm:W,blank_length_mm:L,blank_thickness_mm:b.thickness,
  blank_axis:b.axis,blank_edge_code:b.edge_code,blank_cutouts:b.openings});
 if(issue)throw Error(issue);
 const P=2*(W+L),eps=1e-6,holes=[],patches=[],outer=[];
 const fail=()=>{throw Error('Не удалось замкнуть согласованный контур выреза.');};
 const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<eps;
 const first=s=>(s.line||s.arc).slice(0,2),last=s=>(s.line||s.arc).slice(-2);
 const reverse=path=>path.reverse().map(s=>s.line?{...s,line:[...last(s),...first(s)]}:
  {...s,arc:[...last(s),...s.arc.slice(2,4),...first(s)]});
 function along([x,y]){
  if(Math.abs(y)<eps)return x;
  if(Math.abs(x-W)<eps)return W+y;
  if(Math.abs(y-L)<eps)return 2*W+L-x;
  if(Math.abs(x)<eps)return P-y;
  fail();
 }
 for(const [index,op] of b.openings.entries()){
  let path=[];
  for(const {id,points} of openingSegments(op,W,L)){
   const segment={edge:-1,opening:index,side:id,tape:op.bands?.[id]??0};
   const line=(a,d)=>path.push({...segment,line:[...a,...d]});
   const arc=(a,m,d)=>path.push({...segment,arc:[...a,...m,...d]});
   if(op.kind==='oval'){
    for(let i=1;i<points.length;i++)line(points[i-1],points[i]);
   }else if(op.kind==='circle'){
    arc(points[0],points[12],points[24]);arc(points[24],points[36],points[48]);
   }else if(points.length===2)line(...points);
   else arc(points[0],points[Math.floor(points.length/2)],points[points.length-1]);
  }
  if(!path.length)fail();
  const gap=path.findIndex((s,i)=>!same(last(path[(i+path.length-1)%path.length]),first(s)));
  if(gap>0)path=path.slice(gap).concat(path.slice(0,gap));
  if(path.some((s,i)=>i&&!same(last(path[i-1]),first(s))))fail();
  if(op.x&&op.y){
   if(gap!==-1)fail();
   const loop=openingPoints(op,W,L);
   const area=loop.reduce((a,[x,y],i)=>{const [u,v]=loop[(i+1)%loop.length];return a+x*v-y*u;},0);
   if(!area)fail();
   holes.push(...(area>0?reverse(path):path));
   continue;
  }
  // Follow the outer rectangle counterclockwise, replacing the short perimeter
  // interval of each edge cut. A bottom-left cut straddles the origin.
  let start=along(first(path[0])),end=along(last(path[path.length-1]));
  if((end-start+P)%P>P/2){path=reverse(path);[start,end]=[end,start];}
  if(end<start)end+=P;
  if(end-start<eps)fail();
  patches.push({start,end,path});
 }
 patches.sort((a,b)=>a.start-b.start);
 let cursor=Math.max(0,(patches[patches.length-1]?.end??P)-P);
 const limits=[0,W,W+L,2*W+L,P],sides=[2,0,3,1];
 function perimeter(end){
  if(end<cursor-eps)fail();
  const point=t=>t<=W?[t,0]:t<=W+L?[W,t-W]:t<=2*W+L?[2*W+L-t,L]:[0,P-t];
  for(let i=0;i<4;i++){
   const a=Math.max(cursor,limits[i]),d=Math.min(end,limits[i+1]);
   if(d-a>eps)outer.push({line:[...point(a),...point(d)],edge:sides[i]});
  }
 }
 for(const patch of patches){
  perimeter(patch.start);outer.push(...patch.path);cursor=patch.end;
 }
 if(cursor<P)perimeter(P);
 if(outer.some((s,i)=>!same(last(s),first(outer[(i+1)%outer.length]))))fail();
 return outer.concat(holes);
}
function verifyOpeningOutline(panel,path){
 const fail=()=>{throw Error('БАЗИС не сохранил геометрию согласованных вырезов.');};
 if(Number(panel.Contour.Count)!==path.length)fail();
 for(const [i,s] of path.entries()){
  const elem=panel.Contour.Objects[i],points=s.line||s.arc;
  const near=(p,[x,y])=>p&&Math.hypot(p.x-x,p.y-y)<.01;
  if(!elem||!near(elem.Pos1,points)||!near(elem.Pos2,points.slice(-2)))fail();
 }
}
function blankOutline(W,L,cuts){
 const points=[[0,0]];
 let end=0;
 for(const slice of cuts){
  if(!Array.isArray(slice)||![2,3].includes(slice.length))throw Error('Неверный вырез в проставке.');
  const [lo,hi,depth=60]=slice;
  if(![lo,hi,depth].every(Number.isFinite)||lo<end||lo<0||hi<=lo||hi>L||depth<=0||depth>=W)throw Error('Вырез выходит за проставку.');
  if(lo>end)points.push([W,end],[W,lo]);
  points.push([W-depth,lo],[W-depth,hi]);end=hi;
 }
 if(end<L)points.push([W,end],[W,L]);
 points.push([0,L]);
 return points.map(([x,y],i)=>{
  const [a,b]=points[(i+1)%points.length];
  const edge=x===W&&a===W?0:x===0&&a===0?1:y===0&&b===0?2:y===L&&b===L?3:-1;
  return {line:[x,y,a,b],edge};
 });
}
function corniceOutline(width,length,ends){
 const {left,right}=ends;
 if(![left,right].every(end=>[null,'front','back'].includes(end)))
  throw Error('Проверьте стороны запила карниза.');
 const points=[[0,left==='back'?width:0],[width,left==='front'?width:0],
  [width,length-(right==='front'?width:0)],[0,length-(right==='back'?width:0)]];
 if(points[2][1]<=points[1][1]||points[3][1]<=points[0][1])
  throw Error('Карниз слишком короткий для двух запилов.');
 return points.map((a,i)=>({line:[...a,...points[(i+1)%4]],edge:[2,0,3,1][i]}));
}
function cornerStepOutline(W,L,step){
 const a=step.width,b=L-step.height;
 if(!['left','right'].includes(step.side)||!Number.isFinite(a)||a<=0||a>=W||step.height!==27||b<=0)throw Error('Проверьте ступеньку бленды под Gola.');
 const points=step.side==='left'?[[0,0],[W,0],[W,L],[a,L],[a,b],[0,b]]:
  [[0,0],[W,0],[W,b],[W-a,b],[W-a,L],[0,L]];
 return points.map(([x,y],i)=>{
  const [u,v]=points[(i+1)%points.length];
  const edge=x===W&&u===W?0:x===0&&u===0?1:y===0&&v===0?2:y===L&&v===L?3:-1;
  return {line:[x,y,u,v],edge};
 });
}
function gripShelfOutline(depth,width,cuts){
 const points=[[0,0]];
 let end=0;
 for(const c of cuts){
  if(![c.a,c.b,c.depth].every(Number.isFinite)||c.a<end||c.b<=c.a||c.b>width||c.depth<=0||c.depth>=depth)throw Error('Вырез Gola выходит за границы полки.');
  if(c.a>end){points.push([depth,end],[depth,c.a]);}
  points.push([depth-c.depth,c.a],[depth-c.depth,c.b]);end=c.b;
 }
 if(end<width)points.push([depth,end],[depth,width]);
 points.push([0,width]);
 return points.flatMap(([x,y],i)=>{
  const [a,b]=points[(i+1)%points.length];if(x===a&&y===b)return [];
  return [{line:[x,y,a,b],edge:x===depth&&a===depth?0:x===0&&a===0?1:y===0&&b===0?2:y===width&&b===width?3:-1}];
 });
}
function ceilingStepOutline(W,L,step,cuts){
 const {projection:p,height:h}=step;
 if(!Number.isFinite(p)||p<=0||p>100||!Number.isInteger(10*p)||W-p<40||
    !Number.isInteger(h)||h<40||h>1200||h>=L)throw Error('Проверьте верхний выступ боковины.');
 // Cut from the full-width blank. The short ledge continues the bottom
 // edge and both vertical front segments share the front PVC setting.
 const shoulder=L-h,outline=golaOutline(W-p,shoulder,cuts);
 const start=outline[outline.length-2].line[0];
 outline.splice(-2,2,{line:[start,shoulder,W,shoulder],edge:2},
  {line:[W,shoulder,W,L],edge:0},{line:[W,L,0,L],edge:3},{line:[0,L,0,0],edge:1});
 return outline;
}
function golaOutline(width,height,cuts){
 const outline=[],radius=5;
 const line=(x,y,a,b,edge=-1)=>{
  if(Math.hypot(a-x,b-y)>1e-8)outline.push({line:[x,y,a,b],edge});
 };
 const vertical=(x,low,high,edge=-1)=>{
  const a=Math.max(0,low),b=Math.min(height,high);
  if(b>a)line(x,a,x,b,edge);
 };
 const horizontal=(x,a,y)=>{if(y>0&&y<height)line(x,y,a,y);};
 const fillet=(cx,cy,lo,hi)=>{
  const a=Math.max(lo,0),b=Math.min(hi,height);if(b<=a)return;
  const angle=y=>Math.asin(Math.max(-1,Math.min(1,(y-cy)/radius)));
  const point=t=>[cx-radius*Math.cos(t),cy+radius*Math.sin(t)];
  const start=angle(a),end=angle(b);
  outline.push({arc:[...point(start),...point((start+end)/2),...point(end)],edge:-1});
 };
 let last=-Infinity;
 for(const c of cuts){
  const {depth,rawLow:lo,rawHigh:hi,kind}=c;
  if(![depth,lo,hi].every(Number.isFinite)||depth<=0||depth>=width||
     !(kind==='S'&&[73,74].includes(hi-lo)||kind==='L'&&hi-lo===57)||lo<last)throw Error('Проверьте вырезы Gola на стойке.');
  const back=width-depth,cx=back+radius;
  const offset=depth<radius?radius-Math.sqrt(radius*radius-(radius-depth)**2):0;
  vertical(width,last,lo+offset,0);
  horizontal(width,Math.min(cx,width),lo);
  fillet(cx,lo+radius,lo+offset,lo+radius);
  if(kind==='S'){
   vertical(back,lo+radius,hi-radius);
   fillet(cx,hi-radius,hi-radius,hi-offset);
   horizontal(Math.min(cx,width),width,hi);
   last=hi-offset;
  }else{
   vertical(back,lo+radius,hi);horizontal(back,width,hi);last=hi;
  }
 }
 vertical(width,last,height,0);
 const values=s=>s.line??s.arc;
 const first=values(outline[0]),end=values(outline[outline.length-1]);
 outline.unshift({line:[0,0,first[0],first[1]],edge:2});
 line(end[end.length-2],end[end.length-1],0,height,3);line(0,height,0,0,1);
 return outline;
}
// The verified front-panel donor becomes an ordinary front-facing XY board after
// installation: local X points right, local Y up and Z=18 is the outer face.
function edgeGripGroovePlan(blank) {
 const grip=blank.edge_grip;
 if(!grip)return null;
 const boardWidth=Number(blank.width),boardHeight=Number(blank.length),thickness=Number(blank.thickness);
 const toothDepth={'67698':10,'75975':13}[grip.article];
 const {edge,groove_depth_mm:depth,groove_width_mm:width}=grip;
 const side={right:0,left:1,bottom:2,top:3}[edge];
 if(toothDepth&&blank.axis==='front'&&thickness===18&&side!=null&&blank.edge_code[side]==='0'&&depth==null&&width==null)return null;
 if(!toothDepth||blank.axis!=='front'||thickness!==18||side==null||
    typeof depth!=='number'||!Number.isFinite(depth)||depth<toothDepth||
    typeof width!=='number'||!Number.isFinite(width)||width<=0||width>=thickness||
    depth>=(side<2?boardWidth:boardHeight)-2)
   throw Error('Проверьте паз в торце фасада для врезной ручки AKS '+grip.article+'.');
 // Using a symmetric cross section makes its extent independent of the direction
 // in which the trajectory is traversed. Depth is measured from the finished panel edge, including PVC.
 const vertical=side<2;
 const center=(edge==='right'?boardWidth:edge==='top'?boardHeight:0)+((edge==='left'||edge==='bottom')?1:-1)*depth/2;
 const line=vertical?[center,0,center,boardHeight]:[0,center,boardWidth,center];
 const box=[-depth/2,(thickness-width)/2,depth/2,(thickness+width)/2];
 return {article:grip.article,name:'Паз под врезную ручку AKS '+grip.article,line,box};
}

function addEdgeGripGroove(panel,plan) {
 if(!plan)return null;
 const index=Number(panel.Cuts.Count);
 if(!Number.isInteger(index)||index<0)throw Error('Не прочитан список пазов фасада.');
 const cut=panelOperations.AddCut(panel,panelOperations.cutType.freeForm,plan.name);
 cut.Trajectory.AddLine(...plan.line);
 cut.Contour.AddRectangle(...plan.box);
 return {edgeGrip:true,panel,index,plan};
}

function verifyEdgeGripGroove(check) {
 const {panel,index,plan}=check;
 const cut=panel.Cuts.Cuts[index],tolerance=.001;
 if(!cut||cut.Name!==plan.name||cut.CutType!==panelOperations.cutType.freeForm||
    cut.Trajectory.Count!==1||cut.Contour.Count!==4)
   throw Error('После построения у фасада отсутствует заданный паз AKS '+plan.article+'.');
 const element=c=>[c.Pos1.x,c.Pos1.y,c.Pos2.x,c.Pos2.y];
 const same=(a,b)=>a.every((value,i)=>Number.isFinite(value)&&Math.abs(value-b[i])<tolerance);
 const reversed=([x,y,a,b])=>[a,b,x,y];
 const matches=(line,target)=>same(line,target)||same(line,reversed(target));
 if(!matches(element(cut.Trajectory.Objects[0]),plan.line))
   throw Error('Не совпало положение паза AKS '+plan.article+' на фасаде.');
 const [x,y,a,b]=plan.box,required=[[x,y,a,y],[a,y,a,b],[a,b,x,b],[x,b,x,y]];
 const edges=[0,1,2,3].map(i=>element(cut.Contour.Objects[i]));
 if(required.some(side=>!edges.some(line=>matches(line,side))))
   throw Error('Не совпало сечение паза AKS '+plan.article+' в торце фасада.');
 return {moduleName:panel.Name,kind:'edge-grip-groove',article:plan.article,verified:true};
}

function panelMachiningPlan(op,W,L,T){
 const {kind,edge,face}=op;
 const inset=op.offset??0,start=op.start??0,end=op.end??0;
 const alongY=edge==='x0'||edge==='x1',span=alongY?L:W,across=alongY?W:L;
 if(!['x0','x1','y0','y1'].includes(edge)||![0,1].includes(face)||
    ![start,end].every(v=>Number.isFinite(v)&&v>=0)||start+end>=span)
  throw Error('Проверьте торец, пласть и длину обработки.');
 const line={x0:[0,L-end,0,start],x1:[W,start,W,L-end],y0:[start,0,W-end,0],y1:[W-end,L,start,L]}[edge];
 const surface=face?T:0;
 let profile,name;
 if(kind==='miter'){
  const land=op.land,run=T-land;
  if(!Number.isFinite(land)||land<0||land>=T||run>=across)throw Error('Остаток у края должен быть от 0 до толщины детали.');
  profile=[[0,surface],[run,surface],[0,face?land:T-land]];
  name='Запил 45°';
 }else{
  if(!['groove','rabbet'].includes(kind)||!Number.isFinite(inset)||inset<0||
     !Number.isFinite(op.width)||op.width<=0||inset+op.width>=across||
     !Number.isFinite(op.depth)||op.depth<=0||op.depth>=T||kind==='rabbet'&&inset!==0)
   throw Error('Выборка должна помещаться в пласти, а её глубина должна быть меньше толщины детали.');
  const stop=face?T-op.depth:op.depth;
  profile=[[inset,surface],[inset+op.width,surface],[inset+op.width,stop],[inset,stop]];
  name=kind==='groove'?'Паз в пласти':'Четверть';
 }
 return {name,line,profile};
}
function addPanelMachining(panel,op,W,L,T){
 const plan=panelMachiningPlan(op,W,L,T);
 const index=Number(panel.Cuts.Count);
 const cut=panelOperations.AddCut(panel,panelOperations.cutType.freeForm,plan.name);
 cut.Trajectory.AddLine(...plan.line);
 for(let i=0;i<plan.profile.length;i++){
  const a=plan.profile[i],b=plan.profile[(i+1)%plan.profile.length];
  cut.Contour.AddLine(...a,...b);
 }
 return {machining:true,moduleName:panel.Name,panel,index,plan};
}
function verifyPanelMachining(check){
 const {panel,index,plan}=check,cut=panel.Cuts.Cuts[index],count=plan.profile.length;
 const near=(a,x,y)=>Math.abs(a.x-x)<.001&&Math.abs(a.y-y)<.001;
 const matches=(obj,[x,y,a,b])=>obj&&near(obj.Pos1,x,y)&&near(obj.Pos2,a,b);
 if(!cut||cut.Name!==plan.name||cut.CutType!==panelOperations.cutType.freeForm||
    cut.Trajectory.Count!==1||cut.Contour.Count!==count||!matches(cut.Trajectory.Objects[0],plan.line))
  throw Error('Не подтверждена обработка «'+plan.name+'» на детали '+panel.Name+'.');
 for(let i=0;i<count;i++){
  const a=plan.profile[i],b=plan.profile[(i+1)%count];
  if(!Array.from({length:count},(_,j)=>cut.Contour.Objects[j]).some(e=>matches(e,[...a,...b])||matches(e,[...b,...a])))
   throw Error('Не совпало сечение обработки «'+plan.name+'» на детали '+panel.Name+'.');
 }
 return {moduleName:panel.Name,kind:plan.name,verified:true};
}

function resizeAndPlaceBlank(obj,item,log){
 const b=item.blank,source=BLANK_DONORS[String(item.source_sha256||'').toLowerCase()];
 if(!source||b?.schema!==(b?.openings!=null?3:b?.plinth_notch?2:1)||b.finished_dimensions!==true)throw Error('Неизвестный исходник или формат заготовки.');
 const L=Number(b.length),W=Number(b.width),T=Number(b.thickness),E=Number(b.edge_thickness);
 const drawerBottom=/:drawer-\d+-\d+-bottom$/.test(item.blank_item_id)&&b.axis==='horizontal'&&(T===3||T===4)&&b.edge_code==='0000';
 const drawerSide=/:drawer-\d+-\d+-side-(?:left|right)$/.test(item.blank_item_id)&&b.axis==='side'&&(T===18||T===16);
 const cuts=b.spacer_cuts??[];
 if(!Array.isArray(cuts)||cuts.length&&(!/:drawer-\d+-spacer-(left|right)(?:-layer-[234])?$/.test(item.blank_item_id)||b.axis!=='side'||T!==18))throw Error('Неизвестный контур проставки.');
 const thinBack=b.axis==='back'&&(T===3||T===4)&&b.edge_code==='0000';
 const drawerFace=!!b.edge_grip||/:drawer-\d+-\d+-face$/.test(item.blank_item_id)&&b.axis==='front';
 const wardrobeDoor=b.axis==='front'&&/:(?:mezz-)?door-(?:(?:[12]|section-[0-3]|upper|lower)-)?(?:right|left)$/.test(item.blank_item_id);
 const special=b.front_material;
 if(special&&(!wardrobeDoor||!['glass','mirror','mdf'].includes(special)||T!==(special==='mdf'?12:6)||
   b.edge_code!=='0000'||b.machining?.length||b.edge_grip||b.gola_cuts?.length||b.edge_material))
   throw Error('Специальный фасад Blum требует материал без ПВХ и без врезных ручек.');
 const nichePost=b.axis==='side'&&/:niche-\d+-\d+-divider$/.test(item.blank_item_id);
 const kitchenFascia=b.axis==='front'&&/^kitchen-fascia-\d+$/.test(item.blank_item_id);
 const kitchenToe=b.axis==='front'&&/:kitchen-toe$/.test(item.blank_item_id);
 // VMUD returns run from the top of the bottom panel to the 1.5 mm reveal.
 // Match the stable IDs also present in exports made before 9.9.75.
 const cornerReturn=b.axis==='side'&&/:corner-strip-edge-(?:body|end)$/.test(item.blank_item_id);
 const sizedPanel=b.size_step_mm===.5;
 if(b.size_step_mm!=null&&(!sizedPanel||!Number.isInteger(L*2)||!Number.isInteger(W*2)))
  throw Error('Размеры детали должны быть с шагом 0,5 мм.');
 const key=String(item.blank_item_id||'').split(':').pop();
 const kitchenFront=b.axis==='front'&&/^(?:basket-face-[1-3]|dishwasher-face|fridge-(?:lower|upper)|corner-blind|corner-filler|tall-cargo-face)$/.test(key);
 const plinth=b.axis==='back'&&key==='plinth'&&b.edge_code==='1111';
 const toeEnd=b.axis==='back'&&/^plinth-(left|right)$/.test(key)&&b.edge_code==='1111'&&T===18;
 const aligned=b.axis==='front'&&/^door-(?:lower|upper)-(?:left|right)$/.test(key);
 const halfStep=sizedPanel||kitchenFront||wardrobeDoor||b.axis==='side'&&/^fold-return-door-(?:left|right)$/.test(key)||nichePost||cornerReturn||thinBack;
 const validLength=aligned||drawerFace&&!halfStep?Number.isFinite(L)&&Math.abs(L*1000-Math.round(L*1000))<.000001:
   Number.isInteger(L*(plinth?4:halfStep?2:1));
 // A 50 mm corner return includes the 1.5 mm door reveal. Older exports already carry its stable blank id.
 const halfWidth=sizedPanel||thinBack||b.axis==='front'||b.axis==='side'&&(/:corner-strip-edge-face$/.test(item.blank_item_id)||Array.isArray(b.machining)&&b.machining.some(op=>op.kind==='rabbet'));
 const maxWidth=kitchenFascia?2680:b.axis==='back'?3000:1200;
 if(!Number.isInteger(W*(b.ceiling_step?10:halfWidth?2:1))||W<(kitchenToe?10:40)||W>maxWidth)
  throw Error('Ширина заготовки '+W+' мм. Допустимо от 40 до '+maxWidth+' мм с шагом '+(halfWidth?'0,5':'1')+' мм.');
 const shortHood=b.axis==='horizontal'&&/^shelf-(?:hood-floor|vent)-(?:left|right)(?:-\d+)?$/.test(key);
 const shortOven=b.axis==='front'&&T===18&&b.edge_code==='1111'&&(key==='oven-fixed'||key==='drawer-0-0-face'&&L>=75);
 if(!validLength||L<(toeEnd?(L===18?18:40):shortOven?40:shortHood?80:/^vent-(?:mezz-)?[lr][0-3]$/.test(key)?40:drawerSide||b.edge_grip||kitchenFascia||kitchenToe?40:100)||L>3000||!Number.isInteger(T)||(!thinBack&&!drawerBottom&&!special&&(T<10||T>40))||!Number.isFinite(E)||E<.4||E>3||!['horizontal','side','back','front'].includes(b.axis)||!/^\d{4}$/.test(b.edge_code)||/[^01]/.test(b.edge_code))throw Error('Некорректные параметры заготовки.');
 if(b.full_perimeter!=null&&(b.full_perimeter!==true||b.edge_code!=='1111'))throw Error('Для оклейки всего контура нужна схема ПВХ 1111.');
 const expected=b.axis==='front'?{width:W,height:L,depth:T}:b.axis==='side'?{width:T,height:L,depth:W}:b.axis==='back'?{width:L,height:W,depth:T}:{width:L,height:T,depth:W};
 if(['width','height','depth'].some(k=>Number(item.target?.[k])!==expected[k]))throw Error('Габариты заготовки не совпали с её ориентацией.');
 if(!item.material_assignments?.body?.name||Number(item.material_assignments.body.thickness)!==T)throw Error('Не задан подходящий материал заготовки.');
 const panels=[];walkPanels(obj,p=>panels.push(p));
 if(panels.length!==1)throw Error('В исходнике заготовки должна быть ровно одна панель.');
 const panel=panels[0],elements=[1,3,0,2];
 const groove=edgeGripGroovePlan(b);
 const original=[];
 for(let i=0;i<Number(panel.Butts.Count);i++)original.push(Number(panel.Butts.Butts[i].ElemIndex));
 const required=elements.filter((_,i)=>source[i]==='1');
 if(original.sort().join(',')!==required.sort().join(','))throw Error('Торцы исходной панели не совпали с проверенным FR3D.');
 obj.SetDefaultTransform();
 historyOperations.RegisterObjectChanging(panel);
 panel.Contour.Clear();
 const gola=b.gola_cuts??[];
 if(!Array.isArray(gola)||gola.length&&(!/:(left|right|divider-\d+|niche-\d+-\d+-divider)$/.test(item.blank_item_id)||b.axis!=='side'||cuts.length))throw Error('Неизвестная стойка для выреза Gola.');
 const shelfCuts=b.gola_shelf_cuts??[];
 if(!Array.isArray(shelfCuts)||shelfCuts.length&&(b.axis!=='horizontal'||! /:(?:top|bottom|shelf-.+)$/.test(item.blank_item_id)||cuts.length||gola.length))throw Error('Неизвестная полка для выреза Gola.');
 const step=b.corner_step;
 if(step&&(b.axis!=='front'||! /:(?:corner-filler|corner-strip-edge-face)$/.test(item.blank_item_id)||cuts.length||gola.length||shelfCuts.length))throw Error('Ступенька Gola задана на неподходящей детали.');
 const mitre=b.cornice_mitre;
 if(mitre&&(b.axis!=='horizontal'||!/^kitchen-cornice-\d+$/.test(item.blank_item_id)||cuts.length||gola.length||shelfCuts.length||step))
  throw Error('Запил 45° задан на неподходящей детали карниза.');
 const tab=b.ceiling_step;
 if(tab&&(b.axis!=='side'||T!==18||cuts.length||step||mitre||shelfCuts.length||b.vent||b.edge_grip))
  throw Error('Верхний выступ можно выполнить только на боковине 18 мм.');
 if(b.openings!=null&&(cuts.length||gola.length||shelfCuts.length||step||mitre||tab||b.vent||b.plinth_notch||
   b.hanger||b.edge_grip||b.full_perimeter||special))throw Error('Проверьте сочетание вырезов и специальной обработки заготовки.');
 const outline=b.openings!=null?approvedOpeningOutline(b,item.blank_item_id):tab?ceilingStepOutline(W,L,tab,gola):mitre?corniceOutline(W,L,mitre):step?cornerStepOutline(W,L,step):shelfCuts.length?gripShelfOutline(W,L,shelfCuts):gola.length?golaOutline(W,L,gola):blankOutline(W,L,cuts);
 if(b.plinth_notch){
  const n=b.plinth_notch,r=n.radius,h=n.height,x=W-n.depth,m=5*(1-Math.SQRT1_2);
  if(b.axis!=='side'||tab||step||mitre||shelfCuts.length||cuts.length||b.vent||r!==5||
    !Number.isFinite(n.depth)||!Number.isFinite(h)||x<=0||n.depth<=5||h<=5||
    !outline[0].line||outline[0].line[2]!==W||!outline[1].line||outline[1].line[0]!==W||
    outline[1].line[1]!==0||outline[1].line[3]<=h)throw Error('Проверьте контур выреза под общий цоколь.');
  const high=outline[1].line[3];
  outline.splice(0,2,{line:[0,0,x,0],edge:2},{line:[x,0,x,h-r],edge:0},
    {arc:[x,h-r,x+m,h-m,x+r,h],edge:0},{line:[x+r,h,W,h],edge:2},{line:[W,h,W,high],edge:0});
 }
 for(const segment of outline){
  if(segment.line)panel.Contour.AddLine(...segment.line);
  else{const [x,y,m,n,a,b]=segment.arc;panel.Contour.AddArc3({x,y,z:0},{x:m,y:n,z:0},{x:a,y:b,z:0});}
 }
 hangerWindows(panel,b,W,L,T);
 if(b.vent!=null){
  const {u,v,diameter}=b.vent;
  if(!['horizontal','side','back'].includes(b.axis)||!Number.isInteger(diameter)||diameter<80||diameter>315||
     !Number.isFinite(u)||!Number.isFinite(v)||Math.min(u,v,W-u,L-v)<diameter/2+3)
   throw Error('Проверьте границы отверстия для вентиляции.');
  const before=panel.Contour.Count;
  const r=diameter/2;
  for(const sign of [-1,1])panel.Contour.AddArc3({x:u+sign*r,y:v,z:0},{x:u,y:v+sign*r,z:0},{x:u-sign*r,y:v,z:0});
  if(panel.Contour.Count<=before)throw Error('Не создался контур отверстия воздуховода.');
 }
 panel.Thickness=T;panel.PositionX=T;
 panel.Butts.Clear();
 const needsEdge=segment=>segment&&(segment.tape>0||b.full_perimeter===true||b.edge_code[segment.edge]==='1');
 for(const [i,segment] of outline.entries())if(needsEdge(segment)){
  const edge=panel.Butts.Add();edge.ElemIndex=i;edge.Material=b.axis==='front'?'ПВХ В цвет фасада\rВ цвет фасада':'ПВХ В цвет корпуса\rЦвет корпуса';
  edge.Width=T+4;edge.Sign='в цвет корпуса';edge.Overhung=0;edge.CutIndex=-1;
  if(segment.tape){edge.Thickness=segment.tape;edge.ClipPanel=true;edge.Allowance=segment.tape;}
  else setEdgeMilling(edge,E);
 }
 const grooveCheck=addEdgeGripGroove(panel,groove);
 const operations=b.machining??[];
 if(!Array.isArray(operations)||operations.length>32||operations.length&&T<10)throw Error('Некорректные обработки панели.');
 const machiningChecks=operations.map(op=>addPanelMachining(panel,op,W,L,T));
 if(b.hanger?.pocket){
   const pocket=b.hanger.pocket;
   if(b.axis!=='side'||b.hanger.article!=='116404'||T<18||pocket.depth!==9||pocket.run>95||pocket.height!==37)
     throw Error('Проверьте выборку под VOLAT INSIDE.');
   const op={kind:'groove',edge:'x0',face:b.hanger.side==='right'?1:0,width:pocket.run,depth:pocket.depth,
     offset:0,start:L-pocket.down-pocket.height,end:pocket.down};
   machiningChecks.push(addPanelMachining(panel,op,W,L,T));
 }
 panel.Build();
 if(grooveCheck)verifyEdgeGripGroove(grooveCheck);
 machiningChecks.forEach(verifyPanelMachining);
 const list=asList(obj);
 for(let i=0;i<list.Count;i++){
  const child=childAt(list,i);if(isServiceFrame(child)){
   historyOperations.RegisterObjectChanging(child);child.Width=T;child.Height=L;child.Depth=W;if(typeof child.Build==='function')child.Build();
  }
 }
 if(typeof obj.Build==='function')obj.Build();
 const materialChecks=applyProjectMaterials(obj,b.edge_materials||b.openings?
  {...item,blank:{...b,contour_sides:outline.map(s=>s.edge),opening_tapes:outline.map(s=>s.tape)}}:item,log);
 if(materialChecks.length!==1)throw Error('Материал заготовки не подтверждён.');
 if(b.grain_axis){
  if(!['length','width'].includes(b.grain_axis))throw Error('Проверьте направление текстуры заготовки.');
  const along=b.grain_axis==='length';
  const orientation=typeof TextureOrientation==='undefined'?(along?2:1):(along?TextureOrientation.Vertical:TextureOrientation.Horizontal);
  panel.TextureOrientation=orientation;
  panel.Build();
  if(panel.TextureOrientation!==orientation)throw Error('БАЗИС не сохранил направление текстуры заготовки.');
 }
 if(b.openings)verifyOpeningOutline(panel,outline);
 const pendingEdges=new Set(outline.map((segment,i)=>needsEdge(segment)?i:null).filter(i=>i!==null));
 if(Number(panel.Butts.Count)!==pendingEdges.size)throw Error('Не сохранилась оклейка заготовки.');
 for(let i=0;i<Number(panel.Butts.Count);i++){
  const edge=panel.Butts.Butts[i];
  const tape=outline[Number(edge.ElemIndex)]?.tape;
  const valid=tape?edge.ClipPanel===true&&Math.abs(Number(edge.Thickness)-tape)<.001&&Math.abs(Number(edge.Allowance)-tape)<.001:millingMatches(edge,millGauge(E));
  if(!pendingEdges.delete(Number(edge.ElemIndex))||!valid)throw Error('Не совпали параметры прифуговки ПВХ.');
 }
 const anchor=['side','front'].includes(b.axis)?{x:T/2,y:0,z:W/2}:b.axis==='horizontal'?{x:T,y:L/2,z:W/2}:{x:T/2,y:L/2,z:W};
 if(b.axis==='front')objectTransformation.RotateObject(obj,{x:0,y:1,z:0},90,true);
 else if(b.axis!=='side')objectTransformation.RotateObject(obj,{x:0,y:0,z:1},-90,true);
 if(b.axis==='back')objectTransformation.RotateObject(obj,{x:1,y:0,z:0},90,true);
 const angle=Number(item.rotation||0),desired=vector(item.position,'position');
 if(![0,90,180,270].includes(angle))throw Error('Поворот заготовки должен быть кратен 90°.');
 if(angle)objectTransformation.RotateObject(obj,{x:0,y:1,z:0},-angle,true);
 const current=vector(obj.ToGlobal(anchor),'anchor'),origin=vector(obj.ToGlobal({x:0,y:0,z:0}),'origin');
 setObjectPosition(obj,{x:desired.x-current.x+origin.x,y:desired.y-current.y+origin.y,z:desired.z-current.z+origin.z});
 if(distance(obj.ToGlobal(anchor),desired)>PLACEMENT_TOLERANCE_MM)throw Error('Не совпало положение заготовки.');
 const finalOrigin=obj.ToGlobal({x:0,y:0,z:0});
 for(const v of [{x:100,y:0,z:0},{x:0,y:100,z:0},{x:0,y:0,z:100}]){
  const actual=obj.ToGlobal(v),expected=rotateScene(blankVector(v,b.axis),angle);
  if(distance({x:actual.x-finalOrigin.x,y:actual.y-finalOrigin.y,z:actual.z-finalOrigin.z},expected)>PLACEMENT_TOLERANCE_MM)throw Error('Не совпала ориентация заготовки.');
 }
 log.push('ЗАГОТОВКА OK: '+item.name+'; '+L+' × '+W+' × '+T+' мм; ПВХ '+b.edge_code+' / '+E+' мм; подрезка включена; '+b.axis);
 return {materialChecks,profileChecks:grooveCheck?[grooveCheck,...machiningChecks]:machiningChecks};
}

const GLASS_SHELVES = {"a3ba7315723500c0cda62751195a2917511e0738924adc0ea76f9416af3aa0d8": 4, "e62793eec974a6ffcc385e5d92d5fb42ad25aa393d4f900569c5fc97288cdade": 8, "acec3cbac6262b250f1abbf901c4804da07748fbf2926948645e0b48eff12bb7": 6};
function placeGlassShelf(obj,item,log){
  const target=item.target, thick=GLASS_SHELVES[item.source_sha256];
  if(!thick || target.height!==thick || !Number.isInteger(target.width)||target.width<100||target.width>3000||
     !Number.isInteger(target.depth)||target.depth<40||target.depth>1200)throw Error('Неверные параметры стеклянной полки.');
  obj.SetDefaultTransform();
  const list=asList(obj),panels=[];walkPanels(obj,panel=>panels.push(panel));
  if(panels.length!==1||Number(panels[0].Thickness)!==thick)throw Error('Исходное стекло не совпало с анкетой.');
  const panel=panels[0],w=target.width,d=target.depth;
  historyOperations.RegisterObjectChanging(panel);
  panel.Contour.Clear();
  for(const line of [[0,0,w,0],[w,0,w,d],[w,d,0,d],[0,d,0,0]])panel.Contour.AddLine(...line);
  panel.PositionZ=d;panel.Build();
  for(let i=0;i<list.Count;i++){const frame=childAt(list,i);if(isServiceFrame(frame)){
    historyOperations.RegisterObjectChanging(frame);frame.Width=w;frame.Depth=d;if(typeof frame.Build==='function')frame.Build();
  }}
  if(typeof obj.Build==='function')obj.Build();
  const frame=readFrame(list);
  if(distance(frame.size,{x:w,y:thick,z:d})>PLACEMENT_TOLERANCE_MM)throw Error('Не совпали габариты стекла.');
  placeByFrame(obj,frame,item,log);
  return {materialChecks:[],profileChecks:[]};
}
const SHELF_HOLDERS = new Set([
  "879fbb8813f26ff84573bc25eeb6d2eb0ef9c792d438af4f23fd8b8e22561eb2",
  "7f4c8fa19aa9e40f5ccec66a654da8102981f6e05273793d59b7f1304a58e7c6",
  "835eec7c084ee39ef7d2abf0559c9b24956370fbd52769cd4bba02260294efaf",
  "7a04d29a9144586b863f1efa94bcc220f69a3e3b03e4f7c26a87f045ab7f3026",
  "a3c8cb4777991f725662ae258c0c75b4ce244417722e7a557aea3f2336c8510d",
  "4648a3f9b56b10993f4de071306d4b817bae629a2d5c78e1c519310a98a4aaaa",
  "e4b91d80b94fce9574629450793462093d30b42f25ee3f3e54c852e9526f4383",
  "78bcf112c03e59ce71fe42582289c122142d38859253bc18d162dde130521c62",
  "43351b998c22536fb3292d574f9f123df85c5572c5ac7f9f063cf3aa3320b2bd",
  "39c87e175be8dac0ebbdf70f35dbd4c0f006e6f1440d2d1f2092d69f9d1700cb",
  "7628969d1ea59f7ebef4e4a7bc3a1a6ef29cb7206d2dde6a78fe834781ea6179",
  "0823048ed2dee11dbb9a194933bc9f5c89892a11489e1ac2845fa70bedbc8eb3",
  "cf72a81dc2c56a8abf269d845ecd99a0176d5bc4582cde45e738c1eabd3623f9",
  "dd48218e33581747eed02fc0d29114aad9a85c4b27605a157f40f0f269333b21",
  "03101f244deff7c44774b283ffba09d1dec237703155cf1d38671083424933a0",
  "a26ca9da7c9cdb75935fb56cda96d1bd9aa873f908617a8620dd6bbea7f30045",
  "1ae14d79bb1b3852fbe794dc9a130d068474aedde7ae64e27e0e3ebe91470053",
  "6efefc396fdb85865447d35808db1872352eff61bf52c932bf876df0e2da4bc3",
  "19c91fbcfb728e55b51596b8c52b7be8d8d7e5956baf82d6f82d5a7aeca0185a",
  "6451826c6b81e00084319c8fbc87d526bb0fe8869901fd1941c3514ade61acc6",
  "a09395dd224b77151e7b49453fc9d11bfc600f889226403acbbbe6b9ec3b0ff6",
  "176eaf1c2110f16e0583cdf5c39418539ca4fc1e2f1f7862f809f7f2a347de17",
  "cd07167c3257cf83088552d1db5be514da510241584b09c2829d42c2074ee31b",
  "70beead8504598428e7b6c3ab4ed43a6bf782c670873ca9247f2b541f62cb6b8",
  "0d47361fc7bc5bc8a92d502f09b3b2a4b9bc363abd750131182e8cbffdc56060",
  "9f175f967733d68ade214e72a7fded92588b1d1e697d9d190591551d26d828f4",
  "15dbc92cb6ece7185083c7f02c6f502f6ce62724159d8d5be6d0181ba971856c"
]);
const AKS_CATCH_HASH = 'ef3848c9a121c9519558023c55e89ac63894d61e26f77ae399f94dc746098de6';
const JOINT_HASHES = new Set([
  AKS_CATCH_HASH,
  'fcb9117249ea0270cdb9bf4e9fb0a7a1396a4d567fe66413743b1d3ae174551c',
  '4a150593daa0c051c43999785038ee084a2f38cbdde758fede483902e4933b72',
  'af876819d041ee19ab0217cc9d266210c70480206a1de1652847c12d7af65783',
  '9b2679f72e617fd3eb989d95f65b5c2f5ac979380e2963d8cb272228597f6589',
  '0f16c55b1530f9e49d3208b7e5b17d58076c491658bd01d5a3110850da36291c'
]);
function isShelfSupport(item) {
  return SHELF_HOLDERS.has(item.source_sha256);
}
function isBlankHook(item) {
  return item.source_sha256==='0c7176c2b675cfb48eb2f5de2ba6adbebb09d7c315c30b6f6d07628808dac3db';
}
function isNativeSocket(item) {
  return ['2d8945a5176981eebe0b9206ce3c6f1d47aa3e77baebe13ef586e7586138f485',
    'e97c325787e7237bb18511ceae98a5e00c1570f00eec914c79d52f02a152ca0d'].includes(item.source_sha256);
}
const MYSTI_12_22_HASH='a26ca9da7c9cdb75935fb56cda96d1bd9aa873f908617a8620dd6bbea7f30045';

function placeMystiBelow(obj,item,shelfPanel,log){
  if(!shelfPanel)throw Error('MYSTI 134762: отсутствует связанная полка.');
  const bottom=vector(shelfPanel.GabMin,'shelf.min').y,top=vector(shelfPanel.GabMax,'shelf.max').y;
  const parts={};
  function visit(parent){
    const list=asList(parent);
    for(let i=0;i<Number(list?.Count||0);i++){
      const child=childAt(list,i);
      if(!child)continue;
      const name=String(child.Name||'').trim().toLowerCase().replace(/[х×]/g,'x');
      if(name==='15x14'||name==='5x8')parts[name]=child;
      else visit(child);
    }
  }
  visit(obj);
  const cup=parts['15x14'],pin=parts['5x8'];
  if(!cup||!pin)throw Error('MYSTI 134762: не найдены присадки 15×14 и 5×8.');
  const origin={x:0,y:0,z:0};
  const start=part=>vector(part.ToGlobal(origin),'drill.start');
  const tip=()=>vector(cup.ToGlobal({x:0,y:0,z:-14}),'drill.end');
  obj.SetDefaultTransform();
  if(tip().y<start(cup).y)objectTransformation.RotateObject(obj,{x:1,y:0,z:0},180,true);
  const angle=Number(item.rotation||0);
  if(angle)objectTransformation.RotateObject(obj,{x:0,y:1,z:0},-angle,true);
  const desired=vector(item.position,'position'),at=start(pin),root=start(obj);
  setObjectPosition(obj,{x:root.x+desired.x-at.x,y:root.y+bottom-start(cup).y,z:root.z+desired.z-at.z});
  const mouth=start(cup),end=tip(),side=start(pin),tol=PLACEMENT_TOLERANCE_MM;
  if(Math.abs(mouth.y-bottom)>tol||Math.abs(end.y-bottom-14)>tol||end.y>top+tol||
     Math.abs(side.y-bottom-8.5)>tol||Math.hypot(side.x-desired.x,side.z-desired.z)>tol)
    throw Error('MYSTI 134762: не подтверждена посадка снизу полки.');
  log.push('MYSTI 134762: нижняя пласть Y='+bottom+'; вход чашки Y='+mouth.y+'; конец присадки Y='+end.y);
  return {materialChecks:[],profileChecks:[]};
}

const LEVEL_FOOT_HASH='9d939e3cbf71b17dad69eacce37b305d323b6dc2e7898e3861e6772f81c87090';
const PLINTH_FOOT_HASHES=new Set(["748f7dfc9c5e9f6795cf2af7a84e261b02a56917f7d83ddb61bc1640a88965ea", "208e694dcad2eb55bd56d725d85d95351df2ca8fb3e841127ddd19b357632860", "ae4cf4ff04e7da78b75e4cc7e800d8c52d7eae0afdc4ed09d5155332840b3865", "ec84ce11e6a2e25315a994fb2b76230e4ccb988c7fc82de2f9b742d95d7a1081", "98382596ab2a3344276158b199f9d18b107759d2b1b8e86362bfeb207439e18b", "cb7d9bd05315ea0cb9bea26e4302f0b5ca62e563b4fb0510a3a54496b089126e", "6c710edd9a5d650b67459062cdd1a09877aaf123e17cb5007e12e768529cbcc1", "766fb6eff1d5eb4d04af73dd4b8ed5512b73a85a671a9f7e8691ce513854993e", "22bff0468a0c2cfeb2a0acf117d92bb0074b9cbe00c1e17c43dd75e162465a80", "4febd80d47e28b27f566c45672eff2e98f706f1a34eafadfabdde6cb667caea8", "ab31999962007aec93d8dc26de164ab74b504c3c5f255f539ba4ebb735fe94ce", "c95ec7be2657c40c8d5cfad290f16f2820ce468086fa1f2327b4cac22c5246d2", "4361ae54c01d70112ac344aa69c3cef378016445816c9f8310379eb4c3c2a14f"]);
const DECOR_FOOT_HASHES=new Set(["8e5a16d9956d6cc3fe83bb956efa6f2fbbcf154021dae24ef12d27f937148482", "8943473375e27728456acb4fd207b4c1a43547d56bfb7d1599cfca4df0a5d014", "14be137918290b75811c40e4a1ad25ebf24e317ea29f8e977f7bbfceb19dad7b", "bb3c2155063cffd65548bc48ed0a6de75efd23413ecc1aff35ab5a4656ddfb3f", "021d18272cbe1b6b2bbed8b05e5cbfe087139c0996440309d318fa9c962e8198", "be9dbb7582a032df86b3b30cfc6e1834d8fd4cbbccf51a202d721185d68e753c", "88cb3a5035461b8d36c92a1cd644a27f4f2f0803da64ef76a51fc5b590eb65e4", "0b837bd675835ef7f7d0d9d13190bb99249577bd29c6bc6956c6809d33ee7221", "5c329c7e5f4442b236f1b666f81ab3f316b75f202191edc2de5456c97e1987de", "5fd7daf70006271c13c76f6c73207c86a89eedc31ccca4baada738febef42d77", "30994de3bc4e65c7657a9965e0c0f0062548c11a4f0935037d33b08c87fe1658", "b6ead9fd0a5f35194e99384216c1647d388257d4d9b99d98fe3c3a2dcea1bace", "c8b44cfc0fc101cbde4a12b59792a34d1f9b052e0e85e1d5328a33eb7e6591e5", "3331e8a7f437e2ffd2912e2bc2c6fa6e857842cf8d824eacf18e5f046bb3e958", "967b9020e7a9dbd1e143d11d5e522796304503588978bfe93a04bc4bba9a437d", "195cfe594ec2baede2716e647e7bceffac2e213f266d8b61407b52d63f245eb1", "b274b3752f1290bdb2a65337db6ace1af457bf0205812d341aea3a5c0173b2df", "a1adc402790028bf18ebacdbf169766afcc6d8c9609ad77e90a1c36430874e87", "e4ac7f127c69516012fdf829c970f05baff21ba9a7e9b76b96d1059be9030a62", "3e110c4214712fe59ffbe72403ad0ea5d04ed195ed5d144b7f7de5349449bbb8", "1e082afcc978b4b51b62c0e41cf2006950f8cb2e4c910e5e5b6e316e190cd8be", "ac692afbca8b10a875a541d57e2e23b908538bfa1a42dc2a0b8ebd6b880b0de9", "264b1626df9fba0c47b8d7d869fca499af30e42d25c5589ccd6242749eac81de", "3875508a8152782114efa69cc3566cccfc69bc1622cc2bda30afb72e6e698f70", "e68b9f0ad8fb28c48229fa0329611e34a2b1ce2c20ff727d3264c0b2306979fd", "3b036db1f903a3611d6f39fd1c64bfc2f8b1cec9ee3eed73aaf00dff6cbed572", "851e518b720f3e9fe9ce0bd1939250e1175e3ecae5e6161a87a74e897d46719d", "51eb071e8e734de6ca91f37e8420b8367018ab5e613f4f8b84b962dddac8ea4c", "899deba122e016286e3e7e7fd34be4eda1c03f3961f7afe350c164ff92caffe9", "f25e24d3936df7c2f2dce81153f41782ab107c16565c0a39b82300c4113955bb", "9987d84fa215787c5557173eb6b7ac69f373dbb6165e69053fded38a28085544", "712977c33a001596db76de7253c8b7cded2805c8064e5eb4a423531b381b4240"]);
const CORNER_HINGE_ARTICLES = {
  "a3283731f5390b690957bbb9aaf19c4df628775d59213797e1f06712bf423085": "79B9550",
  "3608342be5366b64ef71942bbb6ff5cc761c8a725aca35676636f5ac625cc9d4": "18845",
  "4caa3b77b24469e9c5de0452a929aac6be3ed872705d8027298acf7d0e18f66f": "65559",
  "d6599b295729a25babae7ebc37dfe6c20c6eeaf8a6f4979e593ad910cb491cfa": "117003"
};
const PRIME_HINGE_ARTICLES = {
  "eb7436d27e201f89cede536295d2439a7c2f63f8cadcec96de70bf31ca892c45": "112710",
  "091bc84cfacfe9e2eec584cd82b9815a369da162c49673ca232445fcb5b60918": "112712",
  "51f4cc956aae2ac3f755f46c3ef8ff43bc3444933205a93bbbc135b1bbeb5e0b": "112703",
  "b9d9f3adbde21d51ef6dbc849b586efca01974fa32c8f6575daa8fa2b60ae10c": "112708",
  "d7666b03a0e3f38b71637997b6004ceb69fa9089ca9d77b3825fb9878154820e": "122557",
  "0c65b58e2b483d3706437fcf5dee2efc6d0f6b70b5d5c63bb1f4f9fa6a7dc54a": "122555",
  "ce3d78d826fc72b74913bd038307e7bdb5753662b66149c64914b8d43ad67959": "122556",
  "940ec2945c654b6451b2fd94f5b96e313e2323b531146eff6fb055a571da2d89": "112706",

  "fa4fb4dfa6310cdec87d25d683a7d5e1d5923470bed7ae25c3f35923cf7166a8": "112595",
  "6e1ea6201e047c50e3bf6999981032f5c4cdf999857c7bfae60654400bcbf211": "112644",
  "02faf3bacddea51bbca29b096e2cd4335ebddad9cce87e3eee6e272fc8172579": "113403",
  "e1ca5ff73ee7b68424d1ba6e2126f89edb458c4587583e43c20bc96b5579351d": "112643",
  "73dc99596463a540c5ea5e22a513fb584dc6b3818855bf667ea1c01fe5b62f9e": "112708",
  "7ecead3bab9db7074278a7f7828725edab80a71c47b0a90a34d10b9cd4143198": "112703",
  "ec910e25e81f6cc0d21feb490f8f75aec9ca702b6861e3f32e84fd2cfc5f7786": "112650",
  "54d0e9115b9f9c64d288b344e3a62e20d16d902c40c7dab6de2b559baa4478b8": "113408",
  "f489112cca5d1723701632860800a406bddc7d532be77520c16b528e3f8fc71e": "112649",
  "99fb5e120020a3173a76dbc8b567739d45774700c4d40c9b4ba76551a078849e": "113405",
  "72d7aaec991ef421ed2f387596e52501c6dbf4ce72bed8826ab08c3155cfe32d": "112712",
  "fa4837cd9dfbe912605ae12be725ee52959ca98a49455ffe734fcd1bddb35775": "112710"
};
const PRIME_INSET_CUP = {
  "ec910e25e81f6cc0d21feb490f8f75aec9ca702b6861e3f32e84fd2cfc5f7786": {
    "compressedOffset": 2324,
    "payloadBytes": 1258340,
    "sourcePayloadSha": "76c3732d5760e3bcfc0318aaed00509f1d703306e00d6d8f304e6ef65af7f3f1",
    "targetPayloadSha": "cbca6077ea4817b7dd56d131606653ad0a6ccc358efa780e9dc78c66c208a9cd",
    "yOffsets": [
      1256581,
      1256841,
      1257047,
      1257536,
      1257771
    ]
  },
  "54d0e9115b9f9c64d288b344e3a62e20d16d902c40c7dab6de2b559baa4478b8": {
    "compressedOffset": 2411,
    "payloadBytes": 1258367,
    "sourcePayloadSha": "11c4e9d8d5887a9c9c5033b1ace9ab6ccb98739d19bc0398e805676b8ae7625d",
    "targetPayloadSha": "ad99d2de51ed7364561848ae4a27ea4e16b00519a7beebb40a62d4a9a46121f6",
    "yOffsets": [
      1256297,
      1256532,
      1257332,
      1257592,
      1257798
    ]
  },
  "f489112cca5d1723701632860800a406bddc7d532be77520c16b528e3f8fc71e": {
    "compressedOffset": 2239,
    "payloadBytes": 1219250,
    "sourcePayloadSha": "6ac52177643d60131d9ec769057975063a8089a6d964259a6144d084657846f8",
    "targetPayloadSha": "6d667df2e21d9ecda5f24552db93cc32506bd4ed7003a1bc7e0a310182efa2e6",
    "yOffsets": [
      1216948,
      1217426,
      1218206,
      1218466,
      1218675
    ]
  },
  "99fb5e120020a3173a76dbc8b567739d45774700c4d40c9b4ba76551a078849e": {
    "compressedOffset": 2261,
    "payloadBytes": 1219293,
    "sourcePayloadSha": "6aedb0fab8ed625e1a9dc5561ce263ca2acd65eb1aabdf48081bea5a342c447e",
    "targetPayloadSha": "32f020165e19d1d83c7be4c4909dd3374883ce4d174069c867e0f8866dac6259",
    "yOffsets": [
      1216974,
      1217452,
      1217712,
      1217972,
      1218718
    ]
  },
  "72d7aaec991ef421ed2f387596e52501c6dbf4ce72bed8826ab08c3155cfe32d": {
    "compressedOffset": 2322,
    "payloadBytes": 1258314,
    "sourcePayloadSha": "105b22d1534a2c344b9b33da9e071b8ff9759a0698ca5bd1f75871a9d8f6b518",
    "targetPayloadSha": "9104460b11285729cc0e2af2d5e731b3c75c7820cf4849b3f145f31df4a35f4e",
    "yOffsets": [
      1256564,
      1256824,
      1257030,
      1257519,
      1257754
    ]
  },
  "fa4837cd9dfbe912605ae12be725ee52959ca98a49455ffe734fcd1bddb35775": {
    "compressedOffset": 2237,
    "payloadBytes": 1219244,
    "sourcePayloadSha": "9ccadd9cab5449dc8322d3d0b016582424d2129cf13dc2ddcc0d60429e436af9",
    "targetPayloadSha": "0d2b921010f045b627f3575e83b070621cfa49f128e3b6389f0d9623fb8b8907",
    "yOffsets": [
      1216942,
      1217420,
      1218200,
      1218460,
      1218669
    ]
  }
};
const AQ_PUSH_SHA = '4c2605ea4f491df6d543c89d78680ecddb3021af1e0844ad62933549401806f9';
const Z1_FRONT_SHA = '7688203bddbba4ee1dfcd237c692818dc2ce29ad2681fc9eb973f4ff11278edd';
const Z1_HINGES = {
  "dd19e63384cb6e5c16b2aae49ae350b4ccfe343ff9c961e3de0da01fbdd5a1a9": [
    "71B950A",
    "NI"
  ],
  "2589520907b8c8a1a178226390cf70ff6d576cc9f2024252da1cdb8e43b2dcf9": [
    "71T950A",
    "NI"
  ],
  "2fd679e892376b0444baa9a4cce5ede87ef063e6e467b03933febdb70aa15209": [
    "71T950A",
    "ONS"
  ],
  "a26f0c89e3fc44821c07da9078cc95470f199ffeafd437f797a9d92cd179df71": [
    "70T950A.TL",
    "NI"
  ],
  "89863b7575d8ffbc4cfde96d888486e0d115db1b5ef26591866b5376b1e380ff": [
    "71B960A",
    "NI"
  ],
  "37bc3308e0f88fedab8db3177d8fe7a29d92655609abe65e4ecd11efd45157da": [
    "71T960A",
    "NI"
  ],
  "f6bcba5a308534268d0913f9cdae87e4aaf7fb2f137b6f0b3b379acfd4c735f5": [
    "71B970A",
    "NI"
  ],
  "6d33ec2ad68214286c491380d9bd40c578d27997f834b7bbeef393add607a237": [
    "71T970A",
    "NI"
  ]
};
// Version 9.9.45 pinned repacked copies. Only upgrade a Z1 component of the same type and SKU.
const Z1_ORIGINAL_REVISIONS = {
  "e9fa21aa56315fb5f463793e812cbe0129da0b062b546f70c0b9901113cf174e": "7688203bddbba4ee1dfcd237c692818dc2ce29ad2681fc9eb973f4ff11278edd",
  "2682bdd3bc242de281be70967a662bb1e43406a0dbd19ddad54dbc135a0fdc3e": "dd19e63384cb6e5c16b2aae49ae350b4ccfe343ff9c961e3de0da01fbdd5a1a9",
  "aa1337ec405cb5a2301e4d54790554c737fb8bdb62a23febfb192c099c44762c": "2589520907b8c8a1a178226390cf70ff6d576cc9f2024252da1cdb8e43b2dcf9",
  "7c5b6c95052b993f3bcb4c6f04d554bc63bb4e917460ce71a0c6c74db6a0c739": "2fd679e892376b0444baa9a4cce5ede87ef063e6e467b03933febdb70aa15209",
  "c598c0cc1e012322a0b8df594c18e754bc5b3b96e370ce31247c060e54b7f668": "a26f0c89e3fc44821c07da9078cc95470f199ffeafd437f797a9d92cd179df71",
  "c0f7a8c5243e6b9b3cf82dd2b37a53c37ad54b4217c6f9821cc08ef6da225331": "89863b7575d8ffbc4cfde96d888486e0d115db1b5ef26591866b5376b1e380ff",
  "870c264877efbe73b57be0324d41fc244f535fba01cda24942437177b0682070": "37bc3308e0f88fedab8db3177d8fe7a29d92655609abe65e4ecd11efd45157da",
  "d61407a975c127238d84c53d6b1c95370015fccaad5f9a2318662d0565174b9d": "f6bcba5a308534268d0913f9cdae87e4aaf7fb2f137b6f0b3b379acfd4c735f5",
  "2b0d5e46d0d5ec2f4070d7802689920fae3eb105f94a71b701379d4dc3733f22": "6d33ec2ad68214286c491380d9bd40c578d27997f834b7bbeef393add607a237"
};
function z1OriginalItem(item) {
  const original = Z1_ORIGINAL_REVISIONS[item.source_sha256];
  if (!original) return item;
  const hinge = Z1_HINGES[original];
  const sameFront = item.wardrobe_z1_front && original === Z1_FRONT_SHA;
  const sameHinge = item.wardrobe_z1_hinge && hinge && item.article === hinge[0] && item.finish === hinge[1];
  return sameFront || sameHinge ? { ...item, source_sha256: original } : item;
}
// Exact untouched, single-component workshop FR3Ds, keyed by SKU and finish.
const BLUM_COMPONENTS={
  "79T8500": ["79T8500","NI","hinge","Петля_ CLIP top, (для складных дверей), 60 град., саморез, NI.fr3d","134e19ab6a50b0c8a7917278253c172cb951a1f2485c505a2975e962824457bb",false],
  "71B453T": ["71B453T","NI","hinge","Петля_ CLIP top_ BLUMOTION, (ТОНКИЕ ФАСАДЫ 8-14 мм.), 110 град. EXPANDO T, NI.fr3d","94e4f2bb745430446814e66b4ce5bdab0dbaf9820151aa1ebd3958a910316133",false],
  "71B4500C-mirror": ["71B4500C","NI","hinge","Петля_ CLIP top_ BLUMOTION_CRISTALLO, 110 град., (Зеркало), NI.fr3d","1f8bdfc83c48157053f8e7b8b5c854891866500593ba9caaa6bff46c37971ec2",false],
  "71B4500C": ["71B4500C","NI","hinge","Петля_ CLIP top_ BLUMOTION_CRISTALLO, 110 град., (Стекло, Зеркало), NI.fr3d","7a3d73975fe394a1501a4709afc64ec2462aaa2e6a19e9d505e5e60cf5f6104b",false],
  "71T6550": ["71T6550","NI","hinge","Петля_ CLIP top, Накл., 170 град., саморез, NI.fr3d","d79f4c5ad38a71b48bacda27bc21af15d46c2270b37afabcb7bfe909552d6c32",false],
  "173L6100": ["173L6100","NI","plate","Крестообр. отв. планка петли_ CLIP top, саморез, NI.fr3d","feb8436907859f283fac8de452207c4bf0426644105394ed4d2559c4cb5f0871",false],
  "75B1550": ["75B1550","NI","hinge","Петля_ CLIP top_ BLUMOTION, Накл., (двери от 15 мм.) 107 град. саморез, NI.fr3d","d25e43e22671d872d3d625dc82c0f9d2230674fc83aaef236068e2aa62e5b3e9",false],
  "71B7550": ["71B7550","NI","hinge","Петля_ CLIP top_BLUMOTION, Накл., 155 град., саморез, NI.fr3d","ef20b6b3d3a434010a0b9127146bce3877b89954c669fe7cdf24322c25dbda6a",false],
  "71T0550": ["71T0550","NI","hinge","Петля_ CLIP top_МИНИ, D-26 мм., Накл., 94 град., саморез, NI.fr3d","77f06440f5ecaa16a02d6dc03130f4c0bfad21d6c9c8b46eb3a24cd6ffbeaade",false],
  "71B950A": ["71B950A","NI","hinge","MF_Blum_Hinge_71B950A_NI.fr3d","e8d68b8460d7db90b9bdcd27651bf602bd89474a721fa45a96752f8de735ad78",true],
  "71T950A": ["71T950A","NI","hinge","MF_Blum_Hinge_71T950A_NI.fr3d","c4fe17024c0f33916b149e0e417353515c7b4abc71920bb169838712549b3158",true],
  "71T950A-ONS": ["71T950A","ONS","hinge","MF_Blum_Hinge_71T950A_ONS.fr3d","e01f30b384a1a309f92415ebf857a3aec24adfb483f43a854841cd037eb1373f",true],
  "70T950A.TL": ["70T950A.TL","NI","hinge","MF_Blum_Hinge_70T950A_TL_NI.fr3d","5e21142a6d2baccdf6a40c39d6dcc2fadf1487d56106b3427150069aace40b98",true],
  "71B960A": ["71B960A","NI","hinge","MF_Blum_Hinge_71B960A_NI.fr3d","b51510b150b2c5df0eb10e878c6ef2a5e9010e7eafb5710b18e4e63dd6778667",true],
  "71T960A": ["71T960A","NI","hinge","MF_Blum_Hinge_71T960A_NI.fr3d","328116cf7492958336d5a3464a2d3421ba6820b590050137ee340a6db9a8f2e1",true],
  "71B970A": ["71B970A","NI","hinge","MF_Blum_Hinge_71B970A_NI.fr3d","89db104e8fdb756c1ed4aa99d130bb5269f5d7e9656ca10f55a89420b885b2c8",true],
  "71T970A": ["71T970A","NI","hinge","MF_Blum_Hinge_71T970A_NI.fr3d","58bf1ff41b530472fcf51dd97d9ef78ee590abdd0b5480ac04b47930c8e75349",true],
  "71B3550": ["71B3550","NI","hinge","MF_Blum_Hinge_71B3550_NI.fr3d","400cda9ec987219eba4b3b72e3fe58a7469201fed5b54134121f8e3d3207dc6b",false],
  "71B3550-ONS": ["71B3550","ONS","hinge","MF_Blum_Hinge_71B3550_ONS.fr3d","46d5982eab7cb80fdfe4ee61da33b7ae9620c6df0b0e5c269edf34a059bed90e",false],
  "71T3550": ["71T3550","NI","hinge","MF_Blum_Hinge_71T3550_NI.fr3d","4715d6729769878c18aca79a349dde87bdb4a7ad3871ffa83166afa6657d4649",false],
  "70T3550.TL": ["70T3550.TL","NI","hinge","MF_Blum_Hinge_70T3550_TL_NI.fr3d","e91f45718403cf30d553fd827ec20bad2f07c374117a34f127fe1edafa9cec24",false],
  "71B3650": ["71B3650","NI","hinge","MF_Blum_Hinge_71B3650_NI.fr3d","3a95d3a7af862930d05743da513d2df16951e725070e4f8bab3fafa9ac9b6095",false],
  "71B3650-ONS": ["71B3650","ONS","hinge","MF_Blum_Hinge_71B3650_ONS.fr3d","5165b2922c3541f0d14dd6a3f8c7c6dd102e79ccb345b3ed71647502e2b260e8",false],
  "71T3650": ["71T3650","NI","hinge","MF_Blum_Hinge_71T3650_NI.fr3d","883d3cc80f02e35068fc207a3441497eb08da0e9840f7e5ac1d3f269591b92d8",false],
  "70T3650.TL": ["70T3650.TL","NI","hinge","MF_Blum_Hinge_70T3650_TL_NI.fr3d","a848b61f384c04b3be5c854f76ea9a069ce7464e452d716ef1c4591785c7355e",false],
  "71B3750": ["71B3750","NI","hinge","MF_Blum_Hinge_71B3750_NI.fr3d","3b294648c243eda0cbcfe3d45b3027ce0050e0ba08968edbbd56d9f156cd9b89",false],
  "71B3750-ONS": ["71B3750","ONS","hinge","MF_Blum_Hinge_71B3750_ONS.fr3d","07d2e1f7a0c8d3a809d3215488dba92f8adbf34490ea188657ee1990d921e234",false],
  "71T3750": ["71T3750","NI","hinge","MF_Blum_Hinge_71T3750_NI.fr3d","8d0ce128e120ec56dc336bf54e7a85b4946d267a5d3c30d44a13b522527e7183",false],
  "70T3750.TL": ["70T3750.TL","NI","hinge","MF_Blum_Hinge_70T3750_TL_NI.fr3d","9807724389e47204a4d91dab62741abde09248008cc65cd92c9e2d7cddb69b94",false],
  "175H3100": ["175H3100","NI","plate","MF_Blum_Plate_175H3100_NI.fr3d","4405ba069bc0293abbc2c605c4643a60a9cd64848c06e1680b126cb627646f84",false],
  "175H3100-ONS": ["175H3100","ONS","plate","MF_Blum_Plate_175H3100_ONS.fr3d","71ab30949a83e097f2b088e56b366b76974cb9f12ee1e2c083f709d2a0f7a47c",false],
  "173H7100": ["173H7100","NI","plate","MF_Blum_Plate_173H7100_NI.fr3d","9f021789b13f9031f992045c14a9ad943e349652434ada5584dc99389f421f23",false],
  "173H7100-ONS": ["173H7100","ONS","plate","MF_Blum_Plate_173H7100_ONS.fr3d","f1c5404cfc1e612854398680d7079d265be09254a206b4bd9c1d45f80919a8c8",false]
};
const BLUM_SHA=new Map(Object.values(BLUM_COMPONENTS).map(part=>[part[4],part]));
function blumVariant(sku,finish){return sku+(finish==='ONS'?'-ONS':'');}
function splitLegacyBlum(original){
  const item=z1OriginalItem(original),old=Z1_HINGES[item.source_sha256];
  if(!old)return [item];
  if(!item.wardrobe_z1_hinge||item.wardrobe_blum_part||item.article!==old[0]||item.finish!==old[1])
    throw Error('Артикул старого комплекта Blum не соответствует экспорту.');
  const variant=blumVariant(item.article,item.finish),hinge=BLUM_COMPONENTS[variant],plate=BLUM_COMPONENTS[blumVariant('175H3100',item.finish)];
  const {wardrobe_z1_hinge,production_note,...common}=item;
  const name='Ответная планка Blum 175H3100';
  return [{...item,hinge_variant:variant,plate_sku:plate[0],wardrobe_blum_part:'hinge',mount_blank_id:item.joined_panel_id,source_file:hinge[3],source_sha256:hinge[4]},
    {...common,name,hinge_variant:variant,plate_sku:plate[0],wardrobe_blum_part:'plate',mount_blank_id:item.host_blank_id,article:plate[0],source_file:plate[3],source_sha256:plate[4],
     ...(common.cabinet_block?{cabinet_block:{...common.cabinet_block,part_name:name}}:{})}];
}
function isPrimeHinge(item){
  if(Z1_HINGES[item.source_sha256])throw Error('Для этого места требуется отдельная петля и отдельная планка Blum.');
  const part=BLUM_SHA.get(item.source_sha256);
  if(part||item.wardrobe_blum_part||item.wardrobe_z1_hinge){
    if(!part||item.article!==part[0]||item.finish!==part[1]||item.wardrobe_blum_part!==part[2]||Boolean(item.wardrobe_z1_hinge)!==part[5])
      throw Error('Артикул, отделка или назначение отдельной детали Blum не совпадают с её FR3D.');
    return true;
  }
  const article=PRIME_HINGE_ARTICLES[item.source_sha256]??CORNER_HINGE_ARTICLES[item.source_sha256];
  if(article&&item.article&&item.article!==article)throw Error('Артикул петли не совпадает с исходным фрагментом.');
  return Boolean(article);
}
const AKS_PUSH_SOURCES = {
 "5e95e0024462e6633eaf29e275fab76134843079b27d29c3b0ea7ad10ce7febb": "82722/bored/body",
 "3832625414bdf61e7e1485f8dcb350f578c9e088ea1855cbffaf269b70e6f816": "82722/bored/body",
 "cabbfea99bbec1bccc1960d5a6f70cb00248c893f042044e5b3e476ba30775d4": "82722/surface/body",
 "b3f0c1ca0043ae6c90ba2d98dcf5f42cd647375c14cd09928c1a3c90b5844a5e": "72255/bored/body",
 "bab9c11a66317f61ef56c29b33bfb850c0bbd76fff7e149c4afd0f68a5669261": "72255/bored/catch",
 "c8e6f93bcee4618fc2d8570dd35f1ecc132e9c045c5f696347324fc773e7a245": "72255/bored/body",
 "214ac991d3061ba76cc37e455bb9b46b5dcae9bc82e84c7079c46a67ac8d3000": "72255/surface/body",
 "9508f27c6513c5a6bbfa58b15a2dd8dd9acb069a79705f760ad0069c07976491": "72255/surface/catch",
 "c9fefc1c02fac1de7bc94983ab837f29ba556bf26dd526cc6e6867db91b8d9d4": "73723/surface/body",
 "37241894d71929ca3f0e619bfb7eec92c1dc35230137a994cf9335a36bd63532": "73723/surface/catch",
 "bb2cf9e7796f803c3ece405b306ba3a42679759e2e541c84f5756d7dcaa8a5c8": "115822/surface/body",
 "3a8e6ec10cd30f1b77e7a3277ec26036ba0c41ab321e90e4fda3c93d7b252043": "70787/surface/body",
 "26f901558596e55a549d851e8015ba06247144f4e7020646ae7535073e75406c": "70787/surface/catch",
 "91e0e656f2270153090463d413f0890a4b849bb04ac7c54eb1da13cefbb59244": "74055/surface/body",
 "110a7cafd5c831de29a308885caaa8b83aff7b560fec4a90f0b3cb636aaf1340": "74055/surface/catch",
 "968dfa25f9c31ba5bd0e1b0621bd2b37faa0cfbcb8f37fb0feba6b263a7d050c": "115823/surface/body",
 "1d21b49bf2a4b83c60cb6608c9e0046431f8a785b9a2f7f48f4f6ea36038bad1": "92365/surface/body",
 "c10f4270e8f5583ebc4edfe828dced6f5508edc277743cab450aa61b27bafdd1": "82723/bored/body",
 "5ada1cb5306bc663e3df03184e7c401fb804b6107b8a2d025f76bae77de97e2f": "82723/bored/body",
 "ab7b90f0718d839742b4169f8482338bc18b735699e4aa0da9f5de0cf43d09d6": "82723/surface/body",
 "1cbd31de13c83582f2dedf12eb48e0f1d392650a23f87cb09be8ab1fa9cfa991": "72258/bored/body",
 "e71f1962d3648a4ee7b7dec774b3bbaa3b8949029d5e12fc80be5f1dd199cbaa": "72258/bored/catch",
 "4ee7502da0763dbfcd07c6d549f4dcc4b261243aad8e4c66c45746bc5e1112ea": "72258/bored/body",
 "879200c26fe4cf27c2d6dea7ea6f04fe6a71ff15372a82046f71d5f60cd79722": "72258/surface/body",
 "722aba44241133e8b2ec90b57c15c10c9066125df3722704d7f6739d666227c4": "72258/surface/catch",
 "e85e88272abcfe30f68415639933039720d30c9ca1eb34426c4b6750c211e293": "82724/bored/body",
 "8512718d5525cd040fa0c074408d60e800a8bc5e765f2f954964d3da03beaf75": "82724/bored/body",
 "91598c7067a84080d1a531643c2f70b392708e71cca4f8b4acf7e318dbaa8ba6": "82724/surface/body",
 "d5cccabc210b0b160c74a383ed4b1204f95e8122ea7d01b591d30ffff01b9e46": "72257/bored/body",
 "1e32d1681deaa15fedb75e60d0c2731fcbfd7dd54f90afefb3b9ac07115f69a0": "72257/bored/catch",
 "d327ddec2ceb414bf0ef4010b686b2388b611b37e31ad68577d22f354d6b9cbb": "72257/bored/body",
 "65e8324caf7c4ad5923595bcaf1fd2b2a5bf4afb9f8549b7203ba1d076350f49": "72257/surface/body",
 "0bbfb89e84785b1975869d305e47d474ce2607f7fb7327095c12c62c210fe2de": "72257/surface/catch"
};
const PUSH_ROLL={top:0,bottom:180,left:-90,right:90};
function isSurfacePush(item){
  const expected=AKS_PUSH_SOURCES[item.source_sha256];
  if(expected||item.push_install||item.push_part){
    if(expected!==[item.article,item.push_install,item.push_part].join('/')||!Object.prototype.hasOwnProperty.call(PUSH_ROLL,item.wardrobe_push_mount))
      throw Error('Проверьте артикул, фрагмент и сторону установки типона AKS.');
    return true;
  }
  if(!item.wardrobe_push_mount&&item.source_sha256!==AQ_PUSH_SHA)return false;
  if(item.source_sha256!==AQ_PUSH_SHA||!['top','bottom'].includes(item.wardrobe_push_mount)||item.article!=='09.0019')
    throw Error('Проверьте фрагмент и сторону крепления толкателя AQ.');
  return true;
}
// Keep the supplied mounting plate and pilots fixed. Move the cup, its
// drill and the door-side fittings together by 0.5 mm for a 1.5 mm reveal.
function insetCupBuffer(source,pin){
  const zlib=require('zlib'),digest=data=>crypto.createHash('sha256').update(data).digest('hex');
  if(digest(source)!==pin)throw Error('Изменился исходный фрагмент вкладной петли.');
  const recipe=PRIME_INSET_CUP[pin],raw=zlib.inflateSync(source.subarray(recipe.compressedOffset));
  if(raw.length!==recipe.payloadBytes||digest(raw)!==recipe.sourcePayloadSha)throw Error('Не подтверждена геометрия вкладной петли.');
  for(const at of recipe.yOffsets)raw.writeDoubleLE(raw.readDoubleLE(at)+0.5,at);
  if(digest(raw)!==recipe.targetPayloadSha)throw Error('Не подтверждена присадка чашки вкладной петли.');
  return require('buffer').Buffer.concat([source.subarray(0,recipe.compressedOffset),zlib.deflateSync(raw)]);
}
// Only transform the four exact AKS library files. Never edit the library or
// duplicate ICON's native drilling pins. The output payload is pinned as well.
function magicCornerBuffer(source,pin){
  const zlib=require('zlib'),B=require('buffer').Buffer,digest=data=>crypto.createHash('sha256').update(data).digest('hex');
  if(!pin||digest(source)!==pin.sha)throw Error('Изменился исходный фрагмент магического угла.');
  const raw=zlib.inflateSync(source.subarray(pin.compressedOffset));
  let out;
  if(pin.article==='114073'){
    // Preserve the four upward base axes. Clone their native records as four
    // downward blind pilots on the same centres. Each record is 155 bytes.
    const start=pin.holeList+9,end=start+4*155,holes=B.from(raw.subarray(start,end));
    if(raw.readUInt32LE(pin.holeList+4)!==4)throw Error('Изменилась схема основания FOCUS.');
    for(let i=0;i<holes.length;i+=155){
      holes.writeDoubleLE(-1,i+86);holes.writeDoubleLE(0,i+103);
      holes.writeDoubleLE(1.5,i+120);holes.writeDoubleLE(3,i+137);holes[i+154]=2;
    }
    raw.writeUInt32LE(8,pin.holeList+4);
    out=B.concat([raw.subarray(0,end),holes,raw.subarray(end)]);
  }else{
    // Both ICON assemblies carry the old FOCUS title in the inner kit.
    const at=pin.titleAt,title='Магический угол 900 ICON, графит PRIME by AKS\r112515';
    const end=at+4+2*raw.readUInt32LE(at);
    raw.writeUInt32LE(title.length,at);
    out=B.concat([raw.subarray(0,at+4),B.from(title,'utf16le'),raw.subarray(end)]);
  }
  if(digest(out)!==pin.payloadSHA)throw Error('Не подтверждена присадка магического угла '+pin.article+'.');
  return B.concat([source.subarray(0,pin.compressedOffset),zlib.deflateSync(out)]);
}
// The CAD loader may reject a path that Node can enumerate and hash.
// Keep original names/identity in the project. Give the synchronous CAD call
// a verified private copy, never retry a partially successful CAD insertion.
function loadWardrobeFragment(source,owner,item,log){
  const magic=MAGIC_CORNER_SOURCES[item.wardrobe_fitting],inset=PRIME_INSET_CUP[item.source_sha256];
  const sink=item.sink_kit&&SINK_RUNNERS[item.source_sha256];
  if(item.sink_kit&&sink?.code!==item.sink_kit)throw Error('Неверный исходник под мойку.');
  const long=source.length>=260;
  if(!magic&&!inset&&!long&&!sink?.slice)return modelIOOperations.LoadFastenerOrFragment(source,owner);
  const bytes=fs.readFileSync(source);
  const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
  if((long||sink?.slice)&&item.source_sha256&&(!crypto||hash(bytes)!==String(item.source_sha256).toLowerCase()))
    throw Error('Исходный FR3D изменился после проверки SHA-256. Повторите импорт.');
  const built=sink?.slice?sinkWingBuffer(bytes,sink):magic?magicCornerBuffer(bytes,magic):inset?insetCupBuffer(bytes,item.source_sha256):bytes;
  const folder=fs.mkdtempSync(path.join(require('os').tmpdir(),'mf-')),temp=path.join(folder,'f.fr3d');
  try {
    if(temp.length>=260)throw Error('Для импорта FR3D нужна более короткая временная папка Windows.');
    fs.writeFileSync(temp,built,{flag:'wx'});
    if(!built.equals(fs.readFileSync(temp)))throw Error('Содержимое временного FR3D не совпало. Импорт остановлен.');
    if(long&&log)log.push('FR3D · короткий путь · '+(item.article||item.source_file)+' · '+source.length+' → '+temp.length+' символов · содержимое проверено.');
    return modelIOOperations.LoadFastenerOrFragment(temp,owner);
  } finally {
    try {
      if(fs.existsSync(temp))fs.unlinkSync(temp);
      fs.rmdirSync(folder);
    } catch(e) {
      // A file lock after a successful insertion must not duplicate the fitting.
      if(log)log.push('Не удалось удалить временный FR3D: '+temp+' · '+e.message);
    }
  }
}
function isWardrobeFoot(item){return item.source_sha256===LEVEL_FOOT_HASH||PLINTH_FOOT_HASHES.has(item.source_sha256)||DECOR_FOOT_HASHES.has(item.source_sha256);}
const AKS_SOURCES={
 "e6c686380e647bfe297466c550ef5bc2d56d9aa59116858e9e0c84d3c36543fe": "rail",
 "4f95ecacf81747fcf943799afcd60ab766c86b6f01cddd7507202380676a726f": "rail",
 "cf02a6859028145ac0d324794648d2f0d0123fca178422f1d7c94f320001ca98": "rail",
 "f0b05b07dc4f1791e642f64783cd5fe2be5a7391f73e6c81486b37757faa3251": "rail",
 "f8c55d6c6d625fb8254f1edb62eb0a3ff27251d56c903d7bc979da813a66b5f6": "rail",
 "b7fb80d4c0c4dc81cfa1e108251150344603de3a93b656d1d88ead58ce3e473b": "rail",
 "82565ddbe900aaea32f4458e4f4539614fc2991d4d2f04a9bfbaa3b0fec27fc9": "rail",
 "8b1b878cc3a2c1fb0930e924a335fe49e122838fd8c834410ed1c35c99d034e6": "rail",
 "43f919e32772b358b9ce8007bfcc689c1cf4f4f2174cbded32ac0fe981a692fb": "rail",
 "b2dcde97ae74c4caf7b7eb1b1f3b7eda45de287a1507033c6b4084042074a45d": "rail",
 "af157a94b9d1bf028a10125e4083a756a57380f9a25dd5e5829fbcac5e131263": "rail",
 "a42763872eb2b11abf70197070b13ef80c6d3316d2244dc4ba9122c35e7ed756": "rail",
 "2007597f2e07c019f11b08c9fec979e02e032669d9a6f9353728ba6c923083a2": "rail",
 "01805feeb72c7d85b4ffcd8a1307710d37722547dea489f3679fce431476528c": "rail",
 "5a2e2df9d9988fff9b82123951d0c3e369d3d1975df3eb64de55f3370d5a6c88": "rail",
 "30d7646c2cc627331eab35522a91e1699241f32fc7ef95ddcc1c9e10e000b5e8": "rail",
 "50873562cb03888f232ed1808387b65dd1c447830503031056419ab5a78b9629": "rail",
 "6b0d309c0025ee3d83df92db645f068cc00b01d01ac6791eef2e75f84b8aa77a": "rail",
 "ad03fa8e6556205bb283969d6171020ba919b37c89d9b9bf43fb34e2419a02ca": "rail",
 "7bc88c40f02fa2584244b9a22bb3ce982f0b6df61aee22991876c3a4ecf37625": "rail",
 "982d8a7b8bf8e777c055e4518555ff5a1add3ab8bc80a21b0b63519434220a90": "rail",
 "5982c5e76289382dfcdbae6cf23ab772da2f68c3660c4d22f9e3b89e48094d51": "rail",
 "a54d5767aaaded59b21eccbde404f39afbc3e3501112bc0744a44d40a78c3426": "rail",
 "56a544029687c40a67e149383e0eb280ea83bf534949134685eaa26fdf736f44": "rail",
 "edb5234531b6bcf8273c4fa5e2b31ce53d080d978547d7fe760b46e5f2de94ac": "rail",
 "422f7b567c98e17c0a324a05f13cbe1d8566cc81f55b3d32dcf66a74664472d0": "rail",
 "921f0b702c123ee74b643aa22a8750c7e62ad90469b1eac2627419d2394acef3": "rail",
 "514f9517da6cb8101c858aaf68e45659715f5681bbe29736215c3c61466708e8": "rail",
 "121393a02187764ab3b640e04ce98f86fa1c1b4e5a884f097b6056d62c831611": "rail",
 "2199cb36308f545a944b0b68828d3f8662b2b3cacf4d604a319efcc609047e50": "rail",
 "20e8faffb01ea83f185f695112598e1f379088e376c554e4d03d368af9b1ed4c": "rail",
 "c09e349260d2da0a7d2799843894dd64ca4a0ec3daacb11127150c95fcd91ce3": "rail",
 "53e6710b8ab2866f3e261c89967b57e87a90e1e1e9a32240638b0d97078f1932": "spacer",
 "ab8d8e5fe9323d80fa2a2e31f290d6457888a25173418786e110f11edbd7b2cd": "spacer",
 "a63aae16061fea2d9ce8898cc800bbb35a9987a70c6bdc457c76d4c3305405d5": "rail",
 "e3ab0fc700993432ebb433764daf52b7b836bbd510d6c80595b988ed18fc9c5c": "rail",
 "441291a4733800894460447b3286bb20a2f71114619d118e303955605ae50b75": "rail",
 "2b8f0e9b50a3e536e325c5745d3bb92bf0f75f2fd3b73f6d12b4f6dc1b7cd0f9": "rail",
 "4762add7529f5d859cab5ce2ab77cd7e8fc9a2718f5629639271ddf30d095165": "rail",
 "4a535eac7055cdc45344ef00de193d7c239930d0ab67c59cd814ddadd36f9ebf": "rail",
 "e17551193717cae412e3dad5ded123bd63874add7a4bf124159c38eb9e7cfd74": "rail",
 "7d0c3b476acff01c110dc7ca269636093c86f6066052f223249a98098f6645fd": "rail",
 "ce5f6a80b0f51f23565a1fd5a60773104c36ea8389aa327e842175528cc00d25": "rail",
 "345c31e266772fc8c66117dc388d6f24be59a72e2d0e30845c358862fc3f4e9b": "rail",
 "22c57f699fb61f643979a11bdb25af93de18774621786a33a6ed3b9eaaf58511": "rail",
 "67f28f309b41fbdeffb968e4305a63dfecc9e276ec269adcdfbb1b59a5cb3e4b": "rail",
 "591e7063312b95f3f32eadedfe4da5bd7615c2230fb594c27dcf61fa9e56a5c6": "rail",
 "693713cd98b732f5139bf8863afff9e2a86c2381f47a89be4e105b3a09b4e0b3": "rail",
 "71edc68d2033e0c550ebbeea82dee9a93a0ad2ee20ab64c94db27c73fdba7829": "rail",
 "f6e88128b0440ad6c979328267f539657cdf1f1c89b9f84c82e6dc7144329548": "rail",
 "ade5006fb60529b2c5364fe82e4817167217a2f7ff85eddae436c832d3e2e653": "spacer",
 "04b15b2d8cce72b49cebfd4006e27bbe5ed0635e7292bca84decac0168cd0192": "spacer",
 "3c9027a2bae09c6287c2188cde88d41d71c422b1b855599cf5be755b8dea1362": "face",
 "6f80c2c11c492d75c4d86f7da575df33faa9628d21ed320149349e6044e7ab78": "bolt",
 "ee9421a6e0e6ad8b5c7ba5e16fe42aa71904d2b940f4a28a641d127ec3a54710": "bolt"
};
// Exact AKS 118236 paired catalogue fragment. position is the left inner face at
// the rail's rear mounting plane and 31 mm below the native rail's top, in world coordinates.
const WARDROBE_GOLA_MOUNT_SHA = '52b183958a148d66c3eb843edbf4c9af7f5e894e0c7fe0c1112ee9fdaa869512';

function golaMountParts(root) {
  const list = asList(root), frame = childAt(list, 0), block = childAt(list, 5);
  if (Number(list.Count) !== 6 || !isServiceFrame(frame) || !/118236/.test(String(block?.Name))) {
    throw Error('В исходном фрагменте AKS 118236 не найдены рамка и блок уголков.');
  }
  const metal = asList(block);
  if (Number(metal.Count) !== 4) throw Error('Изменился состав металлических уголков AKS 118236.');
  const legs = [0, 1, 2, 3].map(i => childAt(metal, i));
  const screws = [1, 2, 3, 4].map(i => childAt(list, i));
  if (legs.some(p => !p || !objectTypeChecker.ObjectIsExtrusionBody(p)) ||
      screws.some(p => !p || !/Саморез.*4\s*[*х×x]\s*16[\s\S]*36936/i.test(String(p.Name)))) {
    throw Error('Не подтверждён комплект уголков и саморезов AKS 118236.');
  }
  return {frame, legs, screws};
}

function readGolaMountHole(screw) {
  const holes = screw.Holes;
  if (!holes || Number(holes.Count) !== 1) throw Error('У самореза AKS 36936 ожидается одна присадка.');
  const h = holes[0] || holes.Items?.[0];
  if (!h || Math.abs(Number(h.Diameter) - 3) > .005 || Math.abs(Number(h.Depth) - 3) > .005 ||
      !Number.isFinite(Number(h.Diameter)) || !Number.isFinite(Number(h.Depth))) {
    throw Error('Не подтверждена родная присадка Ø3 × 3 мм самореза AKS 36936.');
  }
  const start = vector(h.Position, '36936.hole'), dir = vector(h.Direction, '36936.direction');
  const end = {x: start.x + dir.x * h.Depth, y: start.y + dir.y * h.Depth, z: start.z + dir.z * h.Depth};
  return {start: screw.ToGlobal(start), end: screw.ToGlobal(end)};
}

function verifyWardrobeGolaMount(check) {
  const {root, span, position, yaw} = check;
  const {frame, legs, screws} = golaMountParts(root);
  const close = (a, b) => Number.isFinite(Number(a)) && Math.abs(Number(a) - b) <= .05;
  const at = (x, y, z) => {
    const p = rotateScene({x, y, z}, yaw);
    return {x: position.x + p.x, y: position.y + p.y, z: position.z + p.z};
  };
  const near = (actual, expected) => distance(vector(actual, '118236.point'), expected) <= .05;
  if (!close(frame.Width, span) || !close(frame.Height, 0) || !close(frame.Depth, 0) ||
      !near(root.ToGlobal({x: 0, y: 0, z: 0}), at(0, 0, 0)) ||
      !near(root.ToGlobal({x: 0, y: 100, z: 0}), at(0, 100, 0))) {
    throw Error('Не подтверждены привязка и габаритная рамка AKS 118236.');
  }
  // Native straight legs and curved bends retain their original local axes and signed extrusion lengths.
  const xOrigins = [31.28827844, 9.76491234, span - 31.28827844, span - 9.76491234];
  legs.forEach((p, i) => {
    const bend = i % 2 === 1, x = xOrigins[i], y = bend ? -2.92031843 : 0;
    const z = bend ? -1.02381997 : -1.33607498, length = bend ? -6.15936328 : -12;
    if (!close(p.Thickness, length) || !near(p.ToGlobal({x: 0, y: 0, z: 0}), at(x, y, z)) ||
        !near(p.ToGlobal({x: 10, y: 0, z: 0}), at(x + 10, y, z)) ||
        !near(p.ToGlobal({x: 0, y: 10, z: 0}), at(x, y, z - 10)) ||
        !near(p.ToGlobal({x: 0, y: 0, z: length}), at(x, y + length, z))) {
      throw Error('БАЗИС изменил положение или форму металлического уголка AKS 118236.');
    }
  });
  const depths = [-14.5, -40, -40, -14.5];
  screws.forEach((screw, i) => {
    const right = i >= 2, x = right ? span : 0, z = depths[i];
    const hole = readGolaMountHole(screw);
    if (!near(hole.start, at(x, -6, z)) || !near(hole.end, at(x + (right ? 3 : -3), -6, z))) {
      throw Error('Отверстие крепления Gola не совпало с внутренней пластью боковины.');
    }
  });
  return {verified: true, article: '118236', span_mm: span, brackets: 2, holes: 4};
}

function placeWardrobeGolaMount(root, item, log) {
  if (String(item.article) !== '118236' || item.source_sha256 !== WARDROBE_GOLA_MOUNT_SHA) {
    throw Error('Не совпали артикул и источник крепления профиля Gola AKS 118236.');
  }
  const span = Number(item.span_mm), yaw = Number(item.rotation ?? 0);
  if (!Number.isFinite(span) || span < 94 || ![0, 90, 180, 270].includes(yaw)) {
    throw Error('Для двух уголков Gola необходимы минимум 94 мм в свету и поворот по стене.');
  }
  const position = vector(item.position, '118236.position'), zero = {x: 0, y: 0, z: 0};
  root.SetDefaultTransform();
  verifyWardrobeGolaMount({root, span: 100, yaw: 0, position: zero});
  const {frame, legs, screws} = golaMountParts(root);
  if (span !== 100) {
    for (const part of [legs[2], legs[3], screws[2], screws[3]]) {
      const p = part.ToGlobal(zero), local = root.ToObject(p);
      const target = root.ToGlobal({x: local.x + span - 100, y: local.y, z: local.z});
      historyOperations.RegisterObjectChanging(part);
      part.TranslateGCS({x: target.x - p.x, y: target.y - p.y, z: target.z - p.z});
    }
    historyOperations.RegisterObjectChanging(frame);
    frame.Width = span;
    if (typeof frame.Build === 'function') frame.Build();
    if (typeof root.Build === 'function') root.Build();
  }
  if (yaw) objectTransformation.RotateObject(root, {x: 0, y: 1, z: 0}, -yaw, true);
  setObjectPosition(root, position);
  const check = {root, span, yaw, position};
  verifyWardrobeGolaMount(check);
  log.push('КРЕПЛЕНИЕ Gola AKS 118236 — два уголка, четыре присадки Ø3 × 3 мм, пролёт ' + span + ' мм.');
  return {materialChecks: [], profileChecks: [], golaMountChecks: [check]};
}

const WARDROBE_DOOR_SOURCES=Object.freeze({
  "e0781e6b0a452f6b7e18b85c4a4969de9a9fd4d99b611c283fd495e6de7a6cc7":{"article":"104221","family":"margarita","fixings":[-64.0,64.0],"diameter":5},
  "2247767c2ca1a8573fa8260d2197e2648cec6c23ee2f3b7a1114d33a265cb9b7":{"article":"104225","family":"margarita","fixings":[-64.0,64.0],"diameter":5},
  "fac29866c9f4f19b8aea471dbd0a9b186a3466cad2e9449580381b8d253f26c5":{"article":"112408","family":"rail","fixings":[-48.0,48.0],"diameter":5},
  "fa013dbbd927d1c4aa4d03945c06069fb704533321a88abbd49849a317f8062b":{"article":"112409","family":"rail","fixings":[-64.0,64.0],"diameter":5},
  "849df260eb5ec3b19d3fb11349b7cb12212edc0edf18e0a1829048aaa968bb51":{"article":"112410","family":"rail","fixings":[-80.0,80.0],"diameter":5},
  "58e309d541302335488ba6f168f5080d611d9f8672928987bef71e1d31ebd045":{"article":"112412","family":"rail","fixings":[-64.0,64.0],"diameter":5},
  "e49201e4e2f60c963ee78b93712687d0d61ad97e723d9d09ba17be077f3b23d2":{"article":"112418","family":"rail","fixings":[-48.0,48.0],"diameter":5},
  "d12351f7b4ada48498f9daebda88fd6c428eca8b3bae38322d31fc7910aa3e6e":{"article":"112423","family":"rail","fixings":[-80.0,80.0],"diameter":5},
  "e0d6a09c1d7e9e785ddad6ee94f48b2707d1a694c398919c41991e2cd45844dc":{"article":"11691","family":"rail","fixings":[-80.0,80.0],"diameter":5},
  "54f2474b35323b8ea1dd11f41d39b2ef28a0b32984852a282c95ba2e64684b01":{"article":"11703","family":"rail","fixings":[-160.0,160.0],"diameter":5},
  "d1fc681b181581bb4b57d0f09f2324e07196940572298100f3856b4bdfc1ccf2":{"article":"11723","family":"rail","fixings":[-48.0,48.0],"diameter":5},
  "61919ff935352b3e6f97c8d4df85866419effb52198bcf9f8bf5330beca707ff":{"article":"11731","family":"rail","fixings":[-64.0,64.0],"diameter":5},
  "966543b071082341c73b509e2622588921809fa1084682326753dc2c64bf10cf":{"article":"11734","family":"rail","fixings":[-80.0,80.0],"diameter":5},
  "32a785c398b04c46b42bcd89cf3c02215c8dcabd801ae0a5458f87e64aac55e2":{"article":"11735","family":"rail","fixings":[-96.0,96.0],"diameter":5},
  "272c1858828b24d90b60fe26ec1521825fd4d39553a7f7d6b700d5f834adff02":{"article":"11769","family":"rail","fixings":[-48.0,48.0],"diameter":5},
  "b729a5dde549e4887c3bdc73ccbafc3754f64ef693a013a8e09022b638b0af5a":{"article":"11782","family":"rail","fixings":[-64.0,64.0],"diameter":5},
  "7e5615861280cc60f0a6dc21ab977d966f257bbf27fee2ec52c93eb038ffa935":{"article":"11783","family":"rail","fixings":[-80.0,80.0],"diameter":5},
  "6ba4492bf7d1498667441aa7cbba379dc00991c1e2278f0b3698dfccf7bd4af3":{"article":"117955","family":"grafitti","fixings":[-64.0,64.0],"diameter":5},
  "e1d2736ee4fa447058bb7d850a2c47c51e72b7946b7e957cbb8e69b0c9988527":{"article":"117956","family":"grafitti","fixings":[-64.0,64.0],"diameter":5},
  "bb74d78dd945d5b993d161936e57c4eac0dffebd3ff9513a4366c25363671e0b":{"article":"117958","family":"grafitti","fixings":[-64.0,64.0],"diameter":5},
  "64666532bbbc0360e4d9b011feb7395ac227de70ccc24d1658fe00c7eff65fc7":{"article":"117959","family":"grafitti","fixings":[-96.0,96.0],"diameter":5},
  "28bcf5c598dbfe3f69fb851f26ca0644e68e364b50f5359024d381a342e686ce":{"article":"117960","family":"grafitti","fixings":[-96.0,96.0],"diameter":5},
  "c7bc4c950970cf757aed89b509b631ac8a304cacee24dd06629ad1244091aad1":{"article":"117961","family":"grafitti","fixings":[-96.0,96.0],"diameter":5},
  "a1d7383a6ac4a98b14ae9aade02111734dfefdad15d8b87f017bc192083ffd38":{"article":"117962","family":"grafitti","fixings":[-160.0,160.0],"diameter":5},
  "c391c38b71bd60cd665d0f194ae77f597ee5711541de4e6ca483877ddc52bb6d":{"article":"117963","family":"grafitti","fixings":[-160.0,160.0],"diameter":5},
  "59e711d248e74537ea1d44a0238f5cbc0c7047e42df4466dc8c9d4cb08b53d10":{"article":"117964","family":"grafitti","fixings":[-160.0,160.0],"diameter":5},
  "81cb6137386cc44a1f8205091f8f6cd554a08c658332d2a36992dfff732a29cf":{"article":"15350","family":"rail","fixings":[-160.0,160.0],"diameter":5},
  "a9e8eaab9aad65e69adc16f6eb5c8931a2fd7f84ab23a41add6821047f9af534":{"article":"15865","family":"rail","fixings":[-64.0,64.0],"diameter":5},
  "cd1c76d4696167efabb0c5f2bcc8ee5e28ff60dc8ede577933f1cf7384289ba0":{"article":"52188","family":"ps15","fixings":[-64.0,64.0],"diameter":3},
  "c9d81e2b3471c4f5f1c0840e362518f80375fca5e65d151eb2217c2e3e007ea4":{"article":"52906","family":"ps15","fixings":[-80.0,80.0],"diameter":3},
  "4dd22cc33d8be21b30e34d7905917ca7d0f6e59645e1b2f96eb61adc4a7e808e":{"article":"61542","family":"rail","fixings":[-48.0,48.0],"diameter":5},
  "2b431f3ba555450956eee08a46017434bf0be39bcb31da2658f93e06fac00904":{"article":"61544","family":"rail","fixings":[-64.0,64.0],"diameter":5},
  "76c0404a11311fcdb294190927222c0afdcb2087a480805ec156c04fa4235686":{"article":"61546","family":"rail","fixings":[-80.0,80.0],"diameter":5},
  "cccc09b65f68c758bcea0f5f7d7df5522edd77c552eafeaaa3812e8072e9d2e7":{"article":"68421","family":"cobra","fixings":[-64.0,64.0],"diameter":5},
  "2c6aae9ef15fa8c0e23a3d72579d88a56eddb5589efd5589976b357a817e1a6d":{"article":"68423","family":"cobra","fixings":[-80.0,80.0],"diameter":5},
  "35edb18d88789c0ff636076a800e04f97a5e41f3af1599b66b475f63e1419a38":{"article":"68424","family":"cobra","fixings":[-160.0,160.0],"diameter":5},
  "1c2dab3c51d13a100664aeb00e770e0ecee0ac649544d2b778e8fc6246540e09":{"article":"79078","family":"rail","fixings":[-48.0,48.0],"diameter":5},
  "6e0468efaaac2b73bdbe81b91be0948943a7993d8e149f8db28bd519afa4a5ed":{"article":"79080","family":"rail","fixings":[-64.0,64.0],"diameter":5},
  "9863493091629b0c50783f62d0d9005c5043f55ec2964924832d4108d2973899":{"article":"79084","family":"rail","fixings":[-96.0,96.0],"diameter":5},
  "ea5817b01fe40205a8a53c8e7fc0ba0838a89ae65e829ce3e282419d7a501317":{"article":"89070","family":"rail","fixings":[-96.0,96.0],"diameter":5},
  "3356352f33978c8e65b09ada9e4e6aa3f06fc6924bb4506648bc70942eb9c11a":{"article":"89072","family":"rail","fixings":[-48.0,48.0],"diameter":5},
  "2ab614b0a51dea47a5a16ed5d0ce5f8544cf0f462810dd90278ebaa6b3983739":{"article":"89074","family":"rail","fixings":[-64.0,64.0],"diameter":5},
  "a80f82a8859000a3f0ccf8e3451372b06b796b5c35956a941027af03d4114606":{"article":"89076","family":"rail","fixings":[-80.0,80.0],"diameter":5},
  "1bff5192644e6d439652eb9ad8f01629b591c5c179218485200511963a3ba0bc":{"article":"89078","family":"rail","fixings":[-96.0,96.0],"diameter":5},
  "a9a8b243c99e8a0200ca2caca76610377c5f142bf688eb4732ac2776bd973486":{"article":"89080","family":"rail","fixings":[-160.0,160.0],"diameter":5},
  "be32eca7f3e2899a66155d4ca5a7e9dca41bd330a2f90e03678ac118a38e4467":{"article":"94132","family":"rail","fixings":[-96.0,96.0],"diameter":5},
  "03e648493b2963c7acb72cfe487994631bcf578eaf5b6303777a5d96097a2436":{"article":"92255","family":"monblan","fixings":[-80,80]},
  "10d71bfce42a1db28f1abfe10b13b4a0267a98cae30540a97788036507d2e270":{"article":"118129","family":"golaC"},
  "18e4803b46aaa3069e370394e2bc5d023914238388f96a90c4f45010dc1503e9":{"article":"118124","family":"golaL"},
  "1af6458ddeb00b169075b4317a8b728ec3afee22ee5eecc081f4fc4d1b7894b1":{"article":"92253","family":"monblan","fixings":[-64,64]},
  "1b99b7a7cd21e35f481ed4ec214d323b38ebc2e7ac7f16c0e0b49f9fa53a8ec3":{"article":"116551","family":"ak700","fixings":[-96,96]},
  "3cc433eaf5a0f093d8751c5767f2949f641b0dbf6494bb04493609708493ee24":{"article":"127170","family":"ak700","fixings":[-48,48]},
  "426a81f190c067b8fd52e1144570bd3c218062d11e17da8cd258090570af917f":{"article":"116548","family":"ak700","fixings":[-64,64]},
  "5d29aacf71dbfc1b2d365f3355a9819d76afa14712b11d61f5efe32655372acb":{"article":"116552","family":"ak700","fixings":[-160,160]},
  "7ed221fa3234d5ba2951f356e82ad95e4ec97d854c823e00bf9134ff9650b968":{"article":"92256","family":"monblan","fixings":[-160,160]},
  "83df4e68bcbad215d52547afc19a60097e8f44c3d3fb9fa84ccb4401da418a9d":{"article":"111214","family":"monblan","fixings":[-528,0,528]},
  "ddbd7d0e3fca6fffcdbb3814e5182e9563dfccb19e751801670b0977796dc584":{"article":"92257","family":"monblan","fixings":[-370,0,370]},
  "fe1dd411e6a9a85f6877a50c830d81af69817e3e407344c69133cebbc4c64100":{"article":"116550","family":"ak700","fixings":[-80,80]}
});

function wardrobeHandleDrilling(root, source) {
  const holes = [], frames = [];
  const edge = source.family === 'monblan', depth = edge ? 3 : 18, diameter = source.diameter ?? (edge ? 3 : 5);
  const mode = typeof fastenerOperations !== 'undefined' && fastenerOperations.holeDrillMode;
  const drillMode = edge ? (mode?.blind ?? 2) : (mode?.through ?? 1);
  function visit(part, readHoles) {
    if (isServiceFrame(part)) {
      frames.push(part);
      return;
    }
    // An inserted fastener can expose the aggregate Holes on the root, or the
    // individual screw holes on children of a compound block. Both are native features.
    const list = readHoles ? part.Holes : null;
    const count = Number(list?.Count || 0);
    for (let i = 0; i < count; i++) {
      const h = list[i] || list.Items?.[i];
      if (!h || !(Math.abs(Number(h.Diameter) - diameter) < .05) ||
          !(Math.abs(Number(h.Depth) - depth) < .05) || h.DrillMode !== drillMode) {
        throw Error('AKS ' + source.article + ': не подтверждена родная присадка Ø' + diameter + ' × ' + depth + ' мм.');
      }
      const start = vector(h.Position, 'handle.hole'), dir = vector(h.Direction, 'handle.direction');
      const end = {x: start.x + dir.x * h.Depth, y: start.y + dir.y * h.Depth, z: start.z + dir.z * h.Depth};
      holes.push({owner: part, start, end, local: profilePoint(root, part, start)});
    }
    const children = asList(part);
    for (let i = 0; i < Number(children?.Count || 0); i++) {
      const child = childAt(children, i);
      if (!child) throw Error('Не прочитана деталь фрагмента ручки AKS ' + source.article + '.');
      visit(child, readHoles && !count);
    }
  }
  visit(root, true);
  holes.sort((a, b) => a.local.x - b.local.x);
  if (holes.length !== source.fixings.length) {
    throw Error('AKS ' + source.article + ': ожидается присадок ' + source.fixings.length + ', прочитано ' + holes.length + '.');
  }
  const rowY = edge ? -7.9 : 0, first = holes[0].local;
  // LoadFastenerOrFragment may choose the inserted fastener's origin rather
  // than the FR3D document's origin. The drill row locates the mounting datum.
  const datum = {x: first.x - source.fixings[0], y: first.y - rowY, z: first.z};
  for (let i = 0; i < holes.length; i++) {
    const hole = holes[i], expected = {x: datum.x + source.fixings[i], y: datum.y + rowY, z: datum.z};
    if (distance(hole.local, expected) > .05 ||
        distance(profilePoint(root, hole.owner, hole.end), {...expected, z: datum.z - depth}) > .05) {
      throw Error('AKS ' + source.article + ': не совпали межосевые расстояния или направление присадки.');
    }
  }
  return {holes, frames, datum, rowY, depth};
}

function placeFixedWardrobeHandle(root, source, item, yaw, roll, log) {
  root.SetDefaultTransform();
  let drilling = wardrobeHandleDrilling(root, source);
  // Fixed handles have no elastic dimension. Some BAZIS loads include the
  // document's standalone helper frame, others return only the actual fitting.
  if (drilling.frames.length) {
    historyOperations.RegisterObjectChanging(root);
    drilling.frames.forEach(frame => objects3d.DeleteObject(frame));
    if (typeof root.Build === 'function') root.Build();
    drilling = wardrobeHandleDrilling(root, source);
  }
  const edge = source.family === 'monblan';
  if (edge) objectTransformation.RotateObject(root, {x: 0, y: 1, z: 0}, 180, true);
  if (roll) objectTransformation.RotateObject(root, {x: 0, y: 0, z: 1}, roll, true);
  if (yaw) objectTransformation.RotateObject(root, {x: 0, y: 1, z: 0}, -yaw, true);
  const position = vector(item.position, 'handle.position');
  const at = vector(root.ToGlobal(drilling.datum), 'handle.datum');
  const origin = vector(root.ToGlobal({x: 0, y: 0, z: 0}), 'handle.origin');
  setObjectPosition(root, {x: origin.x + position.x - at.x, y: origin.y + position.y - at.y, z: origin.z + position.z - at.z});
  const angle = roll * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
  function expected(x, z) {
    if (edge) { x = -x; z = -z; }
    const p = rotateScene({x: x * c - drilling.rowY * s, y: x * s + drilling.rowY * c, z}, yaw);
    return {x: position.x + p.x, y: position.y + p.y, z: position.z + p.z};
  }
  drilling.holes.forEach((h, i) => {
    const x = source.fixings[i];
    if (distance(vector(h.owner.ToGlobal(h.start), 'handle.start'), expected(x, 0)) > .05 ||
        distance(vector(h.owner.ToGlobal(h.end), 'handle.end'), expected(x, -drilling.depth)) > .05) {
      throw Error('AKS ' + source.article + ': родная присадка не совпала с монтажной плоскостью фасада.');
    }
  });
  log.push('РУЧКА AKS ' + item.article + ' — присадок ' + drilling.holes.length + ', положение подтверждено.');
  return {materialChecks: [], profileChecks: []};
}

// An FR3D edge pull is an extruded body and an optional document limits frame.
// Each origin refers to the manufacturer's top-edge pose on an 18 mm facade.
// The visible plane is Z=0, and the unbanded cut edge is Y=0.
const EDGE_PULL_SOURCE = {
  '14d44ea542ce9dd351770b5477d61c623c738afdebc275903c8c907131ad3af6':
    {article:'67698',origin:{x:2.5,y:-39.528125763,z:-47.118537903},length:95},
  '1206b3dbce5cbbfaf413ee9c64091f4488060d2120774fd857533bd21900e2e9':
    {article:'75975',origin:{x:0,y:-39.528125763,z:-46.418534851},length:100}
};

function placeWardrobeEdgePull(root,item,log){
  const src=EDGE_PULL_SOURCE[item.source_sha256],span=Number(item.span_mm);
  const yaw=Number(item.rotation??0),roll=Number(item.handle_roll_deg);
  const rollForEdge={top:0,bottom:180,left:90,right:-90};
  if(!src||src.article!==String(item.article)||item.wardrobe_handle!==true||item.wardrobe_edge_pull!==true||
      item.wardrobe_profile||!item.host_blank_id||item.host_blank_id!==item.joined_panel_id||
      !Number.isFinite(span)||span<=0||span>3950||![0,90,180,270].includes(yaw)||
      !Object.prototype.hasOwnProperty.call(rollForEdge,item.edge)||roll!==rollForEdge[item.edge]){
    throw Error('Проверьте артикул, кромку и длину врезной ручки фасада.');
  }
  const position=vector(item.position,'edgePull.position'),zero={x:0,y:0,z:0};
  root.SetDefaultTransform();
  const bodies=[],frames=[];
  function scan(node,path,names){
    const list=asList(node);
    for(let i=0;i<Number(list?.Count||0);i++){
      const part=childAt(list,i);
      if(!part)throw Error('Не прочитан исходный фрагмент врезной ручки AKS.');
      const p=path.concat(i),n=names.concat(String(part.Name||''));
      if(isServiceFrame(part))frames.push(part);
      else if(objectTypeChecker.ObjectIsExtrusionBody(part))bodies.push({part,path:p,names:n});
      else scan(part,p,n);
    }
  }
  scan(root,[],[]);
  if(bodies.length!==1||frames.length>1)throw Error('Не подтверждён состав врезной ручки AKS '+src.article+'.');
  const body=bodies[0],pose=profilePose(root,body.part);
  const axes=[{x:0,y:0,z:-1},{x:0,y:1,z:0},{x:1,y:0,z:0}];
  if(Math.abs(pose.length-src.length)>.05||pose.basis.some((axis,i)=>distance(axis,axes[i])>.00001)){
    throw Error('Не подтверждены исходная длина или ось врезной ручки AKS '+src.article+'.');
  }
  // The loader can use a different origin with the same native axes.
  const datum={x:pose.origin.x-src.origin.x,y:pose.origin.y-src.origin.y,z:pose.origin.z-src.origin.z};
  const f=frames[0];
  if(f){
    if(Math.abs(f.Width-100)>.05||Math.abs(f.Height)>.05||Math.abs(f.Depth)>.05||
        distance(profilePoint(root,f,zero),datum)>.05)throw Error('Не подтверждена рамка врезной ручки AKS '+src.article+'.');
    historyOperations.RegisterObjectChanging(f);
    f.Width=span;
    if(typeof f.Build==='function')f.Build();
  }
  // The L donor leaves 2.5 mm at each end for separate optional caps.
  // A bare bar occupies the whole specified cut length, including when resized to 100.
  const anchor={x:datum.x,y:pose.origin.y,z:pose.origin.z};
  const check={root,indices:body.path,names:body.names,kind:'edgePull',pose,anchor,
    before:{min:zero},length:span,moduleName:item.name};
  repairNativeProfiles([check],{min:zero},log);
  if(typeof root.Build==='function')root.Build();
  verifyNativeProfile(check);
  if(f&&Math.abs(f.Width-span)>.05)throw Error('БАЗИС не подтвердил длину рамки врезной ручки.');
  if(roll)objectTransformation.RotateObject(root,{x:0,y:0,z:1},roll,true);
  if(yaw)objectTransformation.RotateObject(root,{x:0,y:1,z:0},-yaw,true);
  const centre={x:datum.x+span/2,y:datum.y,z:datum.z};
  const at=root.ToGlobal(centre);
  root.TranslateGCS({x:position.x-at.x,y:position.y-at.y,z:position.z-at.z});
  const a=roll*Math.PI/180;
  function expected(x,y,z){
    const q=rotateScene({x:x*Math.cos(a)-y*Math.sin(a),y:x*Math.sin(a)+y*Math.cos(a),z},yaw);
    return {x:position.x+q.x,y:position.y+q.y,z:position.z+q.z};
  }
  const resized=profileAt(root,body.path,body.names);
  for(const t of [0,span]){
    if(distance(resized.ToGlobal({x:0,y:0,z:t}),expected(t-span/2,src.origin.y,src.origin.z))>.05){
      throw Error('Торец врезной ручки AKS не совпадает с выбранной кромкой.');
    }
  }
  log.push('ВРЕЗНАЯ РУЧКА AKS '+src.article+' · кромка '+item.edge+' · металл '+span+' мм.');
  return {materialChecks:[],profileChecks:[check]};
}

function placeWardrobeDoorHardware(obj,item,log){
  if(item.wardrobe_edge_pull||EDGE_PULL_SOURCE[item.source_sha256])return placeWardrobeEdgePull(obj,item,log);
  const source=WARDROBE_DOOR_SOURCES[item.source_sha256];
  const profile=source?.family==='golaL'||source?.family==='golaC';
  if(!source||String(item.article)!==source.article||
      (profile?item.wardrobe_profile!==true:item.wardrobe_handle!==true)){
    throw Error('Артикул ручки или профиля и исходный фрагмент не совпали.');
  }
  const yaw=Number(item.rotation||0),roll=Number(item.handle_roll_deg??0);
  if(![0,90,180,270].includes(yaw)||![0,90,-90,180].includes(roll)||(profile&&roll!==0)){
    throw Error('Некорректное направление ручки или профиля.');
  }
  if(!profile)return placeFixedWardrobeHandle(obj,source,item,yaw,roll,log);
  const zero={x:0,y:0,z:0},frames=[],profiles=[],checks=[];
  const close=(a,b)=>Math.abs(a-b)<.05;
  function inspect(parent,indices,names){
    const list=asList(parent);
    for(let i=0;i<Number(list?.Count||0);i++){
      const part=childAt(list,i);
      if(!part)throw Error('Не прочитана деталь фрагмента ручки.');
      const name=String(part.Name||''),path=[...indices,i],trail=[...names,name];
      if(isServiceFrame(part))frames.push(part);
      else if(objectTypeChecker.ObjectIsExtrusionBody(part))profiles.push({part,path,trail});
      else inspect(part,path,trail);
    }
  }
  obj.SetDefaultTransform();
  inspect(obj,[],[]);
  if(frames.length!==1||!close(frames[0].Width,100))throw Error('Не подтверждена исходная рамка профиля Gola.');
  const f=frames[0];
  const span=Number(item.span_mm);
  if(!Number.isFinite(span)||span<=0||span>5500||profiles.length!==1||!close(f.Height,0)||!close(f.Depth,0)){
    throw Error('Некорректная длина или состав профиля Gola.');
  }
  const {part,path,trail}=profiles[0],pose=profilePose(obj,part);
  const right=source.family==='golaL';
  if(!close(pose.length,100)||!close(pose.basis[2].x,right?-1:1)||!close(pose.origin.x,right?100:0)){
    throw Error('Не совпали исходные торцы Gola.');
  }
  const expected={...pose.origin,x:right?span:0},before={min:zero};
  checks.push({root:obj,indices:path,names:trail,kind:'gola',pose,anchor:expected,expected,length:span,before,moduleName:item.name});
  historyOperations.RegisterObjectChanging(f);
  f.Width=span;
  if(typeof f.Build==='function')f.Build();
  repairNativeProfiles(checks,before,log);
  if(typeof obj.Build==='function')obj.Build();
  verifyNativeProfile(checks[0]);
  if(item.mitre_end!=null){
    if(source.family!=='golaL'||!['left','right'].includes(item.mitre_end)||span<=26.8)
      throw Error('Некорректный торец для запила Gola L.');
    const body=profileAt(obj,path,trail),left=item.mitre_end==='left';
    // Native Clip keeps the half-space in the direction of the local normal.
    const tip={x:left?26.8:span-26.8,y:0,z:0};
    const toLocal=p=>body.ToObject(obj.ToGlobal(p));
    const point=toLocal(tip),toward=toLocal({x:tip.x+(left?1:-1),y:0,z:-1});
    const normal={x:(toward.x-point.x)/Math.SQRT2,y:(toward.y-point.y)/Math.SQRT2,z:(toward.z-point.z)/Math.SQRT2};
    historyOperations.RegisterObjectChanging(body);
    body.Clip(point,normal);body.Build();
    log.push('Запил Gola 45° · '+(left?'левый':'правый')+' торец · по длинной кромке '+span+' мм.');
  }
  if(!close(f.Width,span))throw Error('БАЗИС не подтвердил длину рамки профиля.');
  if(yaw)objectTransformation.RotateObject(obj,{x:0,y:1,z:0},-yaw,true);
  const position=vector(item.position,'handle.position');
  setObjectPosition(obj,position);
  for(const point of [zero,{x:100,y:0,z:0},{x:0,y:100,z:0},{x:0,y:0,z:100}]){
    const relative=rotateScene(point,yaw);
    if(distance(obj.ToGlobal(point),{x:position.x+relative.x,y:position.y+relative.y,z:position.z+relative.z})>PLACEMENT_TOLERANCE_MM){
      throw Error('Не совпала привязка ручки или профиля к фасаду.');
    }
  }
  log.push('ПРОФИЛЬ AKS '+item.article+' — положение подтверждено; длина '+item.span_mm+' мм');
  return {materialChecks:[],profileChecks:checks};
}

const ROD_SOURCES = {
  "e30b6c6655b100d68ef7b58f3c59f5c8b0fb047cb66eafdc6d40c36bc69d65da": {
    "article": "72536",
    "cutAllowance": 1,
    "axisY": 0,
    "axisZ": 0,
    "screws": 3
  },
  "40672e2acf94907e3ad2623b1487674b4ac70092a69f8d7f50b985497615e083": {
    "article": "113181",
    "cutAllowance": 1,
    "axisY": 0,
    "axisZ": 0,
    "screws": 3
  },
  "1f857fdfe6b194c3c186157a1da8da91f8e946029d8a80a82a3ace06bbcfc1bc": {
    "article": "22109",
    "cutAllowance": 1,
    "axisY": 0,
    "axisZ": 0,
    "screws": 3
  },
  "b7086bf3e1b54b98e535ac90f66502f928e0a542e1fadadb68944c54a522ff5d": {
    "article": "22111",
    "cutAllowance": 1,
    "axisY": 0,
    "axisZ": 0,
    "screws": 3
  },
  "6c068ea5571bdd899349dca42eb26b5d7ab1d4a6f3518c11807b6604c33b2c09": {
    "article": "14066",
    "cutAllowance": 5,
    "axisY": -22.46402,
    "axisZ": 0,
    "screws": 2
  },
  "6aeaa6aa31adfb2578ec68ca89cafba5a843600121f909acb3336c6b7e922a9f": {
    "article": "23007",
    "cutAllowance": 5,
    "axisY": -22.46402,
    "axisZ": 0,
    "screws": 2
  },
  "e53831e2c4fabae1bb26de52852534c1692aa519b35839ff5b0b996a2a0eb8fc": {
    "article": "57975",
    "cutAllowance": 5,
    "axisY": -22.46402,
    "axisZ": 0,
    "screws": 2
  }
};
const PRIME_DRAWER_SOURCES={
  "5d1a1e192df8d5d1e21b959aa70f813fe0c69a5f6d859f43d16e30a2e18aa555": {
    "article": "113641",
    "length": 300,
    "opening": "soft"
  },
  "01bfaeb648dd5623c821836caa4b38c8872a4bc07817e99b6f9f4788322de298": {
    "article": "113643",
    "length": 350,
    "opening": "soft"
  },
  "b4e5a233b15b59948411890d0c928e071f36a5cc46304491a4c5a67369b71659": {
    "article": "113645",
    "length": 400,
    "opening": "soft"
  },
  "794d782c43553991b1316e4053a845d6af2a7f4a63d9b4652756ad55d0dc73d1": {
    "article": "113647",
    "length": 450,
    "opening": "soft"
  },
  "6a3bbd5a0f0f0f4c719d8d8ca25ef5f9079251aa11b628d2a74b110bbbbf9109": {
    "article": "113650",
    "length": 500,
    "opening": "soft"
  },
  "398305861a0c04252ac56b9c7858541bd21e3d8c7cad9e2e3d066eaa19b36beb": {
    "article": "113652",
    "length": 550,
    "opening": "soft"
  },
  "6d9d71cc0c27d26ebbc9136dff493cc34ab1e3c5678e6f129645633e8ec647c4": {
    "article": "113654",
    "length": 300,
    "opening": "push"
  },
  "66bf6e51be006ac2026012dec595e0e99a934e1010bbca21c81c499cd876dd39": {
    "article": "113657",
    "length": 350,
    "opening": "push"
  },
  "64f023c9e65e2e1af7edbf214993d63fc75d6f3b05e7e1c9164b791ec29ce802": {
    "article": "113661",
    "length": 400,
    "opening": "push"
  },
  "4524e2531af5613c58cb92c7ca59bb8bf8ac08a6061ad1df94dcc120e1452790": {
    "article": "113663",
    "length": 450,
    "opening": "push"
  },
  "860cadae78639026025d60014481aa93e7c6ab792278a8e011505a02277c4f41": {
    "article": "113665",
    "length": 500,
    "opening": "push"
  },
  "055d2742fb78c56ac2e94443ff6965c114f459f2ae0a4524187254e3c0db1c68": {
    "article": "113667",
    "length": 550,
    "opening": "push"
  }
};
function placePrimeDrawer(obj,item,log){
 const src=PRIME_DRAWER_SOURCES[item.source_sha256],span=item.span_mm,push=src?.opening==='push',base=push?300:200;
 if(!src||item.aks_kind!=='concealed'||src.article!==item.article||src.opening!==item.opening||src.length!==item.length_mm||
    !Number.isFinite(span)||span<(push?226:200)||span>(push?1206:3000)||(push&&item.cut_mm!==span-206)||
    ![0,90,180,270].includes(item.rotation))throw Error('Проверьте артикул PRIME и монтажную ширину.');
 const zero={x:0,y:0,z:0},close=(a,b)=>Math.abs(a-b)<.05,frames=[],parts=[],rods=[];
 obj.SetDefaultTransform();
 function inspect(parent){
  const list=asList(parent);
  for(let i=0;i<Number(list?.Count||0);i++){
   const child=childAt(list,i),name=String(child?.Name||'').split('\r')[0].trim();
   if(!child)throw Error('Не прочитана деталь направляющей PRIME.');
   if(isServiceFrame(child)){frames.push(child);continue;}
   if(objectTypeChecker.ObjectIsExtrusionBody(child)&&name.startsWith('Штанга')){rods.push(child);continue;}
   // The purchase assembly also starts with Направляющая. Traverse containers first.
   if(Number(asList(child)?.Count||0)){inspect(child);continue;}
   const pilot=name==='6x10',screw=name==='3x1'||name.startsWith('Саморез'),guide=name.startsWith('Направляющая');
   if(!pilot&&!screw&&!guide)continue;
   const at=profilePoint(obj,child,zero),offset=pilot?31.5:0,right=close(at.x,base-offset);
   if(!right&&!close(at.x,offset))throw Error('Не подтверждена сторона крепления PRIME.');
   parts.push({child,at,right,kind:pilot?'pilot':screw?'screw':'guide'});
  }
 }
 inspect(obj);
 if(frames.length<2||frames.some(f=>!close(f.Width,base))||rods.length!==Number(push)||(push&&!close(rods[0].Thickness,94))||
    [true,false].some(r=>['guide','pilot','screw'].some((k,i)=>parts.filter(p=>p.right===r&&p.kind===k).length!==[1,1,2][i])))
  throw Error('Проверьте комплект PRIME: две направляющие, задняя присадка и крепёж.');
 const delta=span-base;
 if(delta){
  for(const f of frames){historyOperations.RegisterObjectChanging(f);f.Width=span;if(typeof f.Build==='function')f.Build();}
  if(push){const rod=rods[0];historyOperations.RegisterObjectChanging(rod);rod.Thickness=item.cut_mm;if(typeof rod.Build==='function')rod.Build();}
  const a=obj.ToGlobal(zero),b=obj.ToGlobal({x:delta,y:0,z:0});
  for(const part of parts.filter(p=>p.right)){
   historyOperations.RegisterObjectChanging(part.child);part.child.TranslateGCS({x:b.x-a.x,y:b.y-a.y,z:b.z-a.z});
  }
  if(typeof obj.Build==='function')obj.Build();
 }
 if(parts.some(p=>distance(profilePoint(obj,p.child,zero),{...p.at,x:p.at.x+(p.right?delta:0)})>.05)||
    frames.some(f=>!close(f.Width,span))||(push&&!close(rods[0].Thickness,item.cut_mm)))throw Error('Не подтверждена монтажная ширина комплекта PRIME.');
 placeByFrame(obj,null,item,log,zero);
 return {materialChecks:[],profileChecks:[]};
}

// All four AKS fragments use +X along the cut. The 1707 diffuser is a separate negative extrusion.
const LIRA_SOURCES={
 'da6733072d75c31e290681fe7fd18ae6aba74fb3dc8e5a5aefc49acc65366e13':{article:'78319',stock:2000,series:'LIRA-1708'},
 '8ddcbe25b719007c6a25d7162e16afa5e8d72e49fe09bf3d7d0a5b4e18f84aaa':{article:'90607',stock:3000,series:'LIRA-1708'},
 'cf5326cf0e02ca008f446b1bc5e038e73d51cc5d394e62dc3346b3ef56753c9b':{article:'89609',stock:2000,series:'LIRA-1707'},
 '5d96d041903c7b65e5613878599346e1f68cccba8c33fa9da3f25706d0e01572':{article:'89672',stock:3000,series:'LIRA-1707'}
};
function placeLiraProfile(root,item,log){
 const stock=LIRA_SOURCES[item.source_sha256],span=item.span_mm,yaw=item.rotation;
 if(!stock||item.wardrobe_lira!==true||item.article!==stock.article||!Number.isFinite(span)||span<=0||span>stock.stock||
    !['horizontal','side'].includes(item.axis)||![0,1].includes(item.face)||![0,90,180,270].includes(yaw)||
    !item.host_blank_id||item.joined_panel_id!==item.host_blank_id)throw Error('Проверьте исходник, длину и пласть профиля LIRA.');
 root.SetDefaultTransform();
 const list=asList(root),frames=[],rails=[],screens=[];
 for(let i=0;i<Number(list?.Count||0);i++){
  const child=childAt(list,i);
  if(isServiceFrame(child))frames.push(child);
  else if(objectTypeChecker.ObjectIsExtrusionBody(child))rails.push({part:child,path:[i],names:[String(child.Name)],direction:1});
  else if(String(child.Name)==='Экран'){
   const nested=asList(child);
   for(let j=0;j<Number(nested?.Count||0);j++){
    const part=childAt(nested,j);
    if(objectTypeChecker.ObjectIsExtrusionBody(part))
     screens.push({part,path:[i,j],names:[String(child.Name),String(part.Name)],direction:-1});
   }
  }
 }
 const separateScreen=stock.series==='LIRA-1707';
 if(frames.length!==1||rails.length!==1||screens.length!==Number(separateScreen)||Math.abs(Number(frames[0].Width)-100)>.05)
  throw Error('Не подтверждён состав фрагмента '+stock.series+' · '+item.article+'.');
 const datum=profilePoint(root,frames[0],{x:0,y:0,z:0}),checks=[];
 for(const {part,path,names,direction} of rails.concat(screens)){
  const pose=profilePose(root,part);
  if(Math.abs(pose.length-100*direction)>.05||Math.abs(pose.basis[2].x-direction)>.00001||Math.abs(pose.origin.x-datum.x)>.05)
   throw Error('Не подтверждена исходная ось детали '+names.join(' / ')+'.');
  historyOperations.RegisterObjectChanging(part);
  // The supplier's 89672 body is labelled white internally despite its correct black stock material.
  if(stock.article==='89672'&&direction===1){
   part.Name=String(part.Name).replace('цвет белый','цвет черный');names[0]=String(part.Name);
  }
  part.Thickness=direction*span;part.Build();
  checks.push({root,indices:path,names,kind:stock.series,pose,expected:pose.origin,length:direction*span,moduleName:item.name});
 }
 historyOperations.RegisterObjectChanging(frames[0]);frames[0].Width=span;
 if(typeof frames[0].Build==='function')frames[0].Build();
 root.Build();
 for(const check of checks)verifyNativeProfile(check);
 if(Math.abs(Number(frames[0].Width)-span)>.05)throw Error('Не подтверждена длина рамки '+stock.series+'.');
 const vertical=item.axis==='side',sign=item.face?-1:1;
 if(item.face===1)objectTransformation.RotateObject(root,{x:1,y:0,z:0},180,true);
 if(vertical)objectTransformation.RotateObject(root,{x:0,y:0,z:1},90,true);
 if(yaw)objectTransformation.RotateObject(root,{x:0,y:1,z:0},-yaw,true);
 const desired=vector(item.position,'lira.position'),anchor={x:datum.x,y:datum.y,z:datum.z-8.5};
 const before=root.ToGlobal(anchor),origin=root.ToGlobal({x:0,y:0,z:0});
 setObjectPosition(root,{x:desired.x-before.x+origin.x,y:desired.y-before.y+origin.y,z:desired.z-before.z+origin.z});
 const depth=separateScreen?6.3:8;
 const end=root.ToGlobal({...anchor,x:anchor.x+span}),seat=root.ToGlobal({...anchor,y:anchor.y+depth});
 const run=rotateScene(vertical?{x:0,y:span,z:0}:{x:span,y:0,z:0},yaw);
 const inset=rotateScene(vertical?{x:-depth*sign,y:0,z:0}:{x:0,y:depth*sign,z:0},yaw);
 const offset=v=>({x:v.x+desired.x,y:v.y+desired.y,z:v.z+desired.z});
 if(distance(root.ToGlobal(anchor),desired)>.05||distance(end,offset(run))>.05||distance(seat,offset(inset))>.05)
  throw Error('БАЗИС не подтвердил концы профиля или посадку '+stock.series+' в паз.');
 log.push(stock.series+' · AKS '+item.article+' · длина '+span+' мм · '+item.name);
 return {materialChecks:[],profileChecks:checks};
}
// The donor poses below come from the supplied FR3D files. Coordinates are local millimetres.
const WARDROBE_FITTING_SOURCES = {"113941-left":{"article":"113941","anchor":[-17.5,0.0,0.0],"pitch":90,"fix":{"Выдвижная вешалка для брюк BRUNO крепл.верх./левое 340*470*130, графит PRIME by AKS\r115591":"Брючница GRIDLI, левая сборка, хром\r113941"},"sha":"2d27156d7872dc1de6d25eaf0fead1d895f20d3366a7a2ef28abb0534ca21bf7"},"113941-right":{"article":"113941","anchor":[17.5,0.0,0.0],"pitch":90,"fix":{"Выдвижная вешалка для брюк BRUNO крепл.верх./левое 340*470*130, графит PRIME by AKS\r115591":"Брючница GRIDLI, правая сборка, хром\r113941"},"sha":"b42a6a39e25d232525bf9b7071a6faacf62712ed2bbfad765af3710c497c8ee3"},"115589":{"article":"115589","anchor":[150.0,0.0,0.0],"sha":"11f100050da5b9d1a78c613e9a266259e2e66f96d1e6ce3a70f05c2d4ce83ec2"},"113950":{"article":"113950","anchor":[147.4,0.0,0.0],"sha":"b6b0cfe8c6c0ac4146a58c2a1fa28a753363d270322dd27fe3ba38a264a19f91"},"113942":{"article":"113942","anchor":[149.991,0.0,0.0],"sha":"ba244e5bf14322bbbe25ed1a5cd1b773bd31000ec31bef49c07945e86271a6a3"},"113951":{"article":"113951","anchor":[147.4,0.0,0.0],"sha":"bf2ac82017189efed796768d01925114edecfd07f4dfa8769a5ab27759c9bc00"},"113946":{"article":"113946","anchor":[149.991,0.0,0.0],"sha":"dbbb7e4a2feb9d11145d3f1087ab27400fbcfb3623e34ded67e5a35a0128befc"},"113943":{"article":"113943","anchor":[149.991,0.0,0.0],"sha":"dd7530c16eca1cdc632f8e6aee5b4b2d05728f4a4d4034eb2f9de853e408ea25"},"113952":{"article":"113952","anchor":[147.4,0.0,0.0],"sha":"c75dbe498f335034b94f16b4c6bcaf6b29ca3d4887dc30a440af632afe062363"},"113947":{"article":"113947","anchor":[149.991,0.0,0.0],"sha":"95047a34ee060d037da0963a095303be855014c172c8e2bb8a9a762c1e52c2d8"},"113944":{"article":"113944","anchor":[149.991,0.0,0.0],"sha":"4aa72f38d3891fa9e704f3ed3b0b5cdbc41839a9f91a7d074e67165dd127a7a6"},"113953":{"article":"113953","anchor":[147.4,0.0,0.0],"sha":"e41333054120352ea764dbeab57d857f3f8eba1abcf6ec07ca0be6cc772e5742"},"113948":{"article":"113948","anchor":[149.991,0.0,0.0],"sha":"6754673fd7c1e59ed2d9a3537f8f3c005f067ca44d460982a99f19b8e45b655c"},"113945":{"article":"113945","anchor":[149.991,0.0,0.0],"sha":"d11015325d4e6edec1b73c61de05eb03fdcc6f4768a4f16bfe89485a4e71d6cf"},"113949":{"article":"113949","anchor":[149.991,0.0,0.0],"sha":"c0dd7dcd89d8acb73399aa0bb536c36b7ae3ffc85b3dfb813ef30df939763b2d"},"115593":{"article":"115593","anchor":[0,0,0],"sha":"910b39a8a47fe52d7f380a753d75a2f081effb317787a949d4578bfeafb22d54"},"115594":{"article":"115594","anchor":[368.0,0.0,0.0],"sha":"f2a7fc42c7ea5ddef30cd039a3c45eeb676f46a19643ce9d5ac3996be175ef29"},"115590":{"article":"115590","anchor":[324.866,0.0,0.0],"sha":"c1e32e53ac093ff3f9e518fa1c86160d8845f3a9b1e27bb1e9913dc59365b5b5"},"115591":{"article":"115591","anchor":[192.644,0.0,0.0],"sha":"f719c75300bed027e581b1cfdd7203fd003ac949a15bd64f341c1f4dc0391383"},"115592":{"article":"115592","anchor":[171.398,0.0,0.0],"fix":{"Выдвижная вешалка для брюк BRUNO крепл.верх./левое 340*470*130, графит PRIME by AKS\r115591":"Вешалка для брюк BRUNO · верхнее правое, графит\r115592"},"sha":"038cbe7c23a09d23ae3ba08b4065011096133233f69710d072dd79325fa33cee"},"115595":{"article":"115595","anchor":[0,0,0],"sha":"6d6fa0203610ad01e0d04485b171714c0b8daaa91724a48ff5fa006e271623ad"},"115596":{"article":"115596","anchor":[170.0,0.0,0.0],"sha":"86dff6792e1fca66736ef56e657a09a5ca9ac88c67108e1b0398a828c62b0837"},"115597":{"article":"115597","anchor":[0,0,0],"ref":564.0,"span":[558,570],"parts":[{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[564.0,25.996,-58.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[564.0,25.996,-78.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[0.0,25.996,-78.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[0.0,25.996,-58.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,25.996,-257.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[564.0,25.996,-257.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[564.0,25.996,-277.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,25.996,-277.0],"f":0},{"n":"Украшения","p":[4.618,-0.004,-49.0],"f":0.5},{"n":"Направлюящая органайзер","p":[282.0,-0.004,-46.0],"f":1},{"n":"Направлюящая органайзер","p":[282.0,-0.004,-46.0],"f":0}],"sha":"81978990af66862c5f9b3d10d7466500b89a2fc5cc573313e4b99003285b71ea"},"115598":{"article":"115598","anchor":[0,0,0],"ref":564.0,"span":[558,570],"parts":[{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[564.0,26.0,-58.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[564.0,26.0,-78.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[0.0,26.0,-78.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[0.0,26.0,-58.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,26.0,-257.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[564.0,26.0,-257.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[564.0,26.0,-277.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,26.0,-277.0],"f":0},{"n":"Орагнайзер","p":[3.691,0.0,-51.0],"f":0.5},{"n":"Направлюящая органайзер","p":[282.0,0.0,-46.0],"f":1},{"n":"Направлюящая органайзер","p":[282.0,0.0,-46.0],"f":0}],"sha":"410c6d0329bd8d4e0f50de3c2d14c746f74b7b099b52df99c3e21990eab1df1c"},"114784":{"article":"114784","anchor":[281.75,0.0,0.0],"sha":"46ee07f2726b058a77e6925a9ec6c638606051733581503f8ba6f711716a13db"},"113901":{"article":"113901","anchor":[281.75,0.0,0.0],"sha":"f1e86a526263c09e89d93879fb7277ce1a21a31dd15ba5ad27fd42b8c4c6d56f"},"123799":{"article":"123799","anchor":[0,915,250],"ref":520.0,"span":[520,670],"parts":[{"n":"Механизм Vento левый белый","p":[0.0,0.0,0.0],"f":0},{"n":"Механизм Vento прав белый","p":[520.0,0.0,0.0],"f":1},{"n":"Профиль","p":[38.0,863.362,227.073],"f":0,"length":444.0,"sign":1},{"n":"Рычаг VENTO левый белый","p":[25.5,242.046,0.0],"f":0},{"n":"Рычаг VENTO правый белый","p":[494.5,242.046,0.0],"f":1},{"n":"Рычаг VENTO центр белый","p":[251.0,2.94,0.0],"f":0.5},{"n":"3x2","p":[520.0,274.5,221.0],"f":1},{"n":"3x2","p":[520.0,274.5,279.0],"f":1},{"n":"3x2","p":[520.0,210.5,221.0],"f":1},{"n":"3x2","p":[520.0,210.5,279.0],"f":1},{"n":"3x2","p":[520.0,82.5,221.0],"f":1},{"n":"3x2","p":[520.0,82.5,279.0],"f":1},{"n":"3x2","p":[-0.0,274.5,221.0],"f":0},{"n":"3x2","p":[-0.0,274.5,279.0],"f":0},{"n":"3x2","p":[-0.0,210.5,221.0],"f":0},{"n":"3x2","p":[-0.0,210.5,279.0],"f":0},{"n":"3x2","p":[-0.0,82.5,221.0],"f":0},{"n":"3x2","p":[-0.0,82.5,279.0],"f":0}],"sha":"3e990373e3f5c4329649dca509394c2b3ce8ec9d90ec779d5c173031fedc5bbd"},"123796":{"article":"123796","anchor":[0,915,250],"ref":520.0,"span":[520,670],"parts":[{"n":"Механизм Vento левый графит","p":[0.0,0.0,0.0],"f":0},{"n":"Механизм Vento прав графит","p":[520.0,0.0,0.0],"f":1},{"n":"Профиль","p":[38.0,863.362,227.073],"f":0,"length":444.0,"sign":1},{"n":"Рычаг VENTO левый графит","p":[25.5,242.046,0.0],"f":0},{"n":"Рычаг VENTO правый графит","p":[494.5,242.046,0.0],"f":1},{"n":"Рычаг VENTO центр графит","p":[251.0,2.94,0.0],"f":0.5},{"n":"3x2","p":[520.0,274.5,221.0],"f":1},{"n":"3x2","p":[520.0,274.5,279.0],"f":1},{"n":"3x2","p":[520.0,210.5,221.0],"f":1},{"n":"3x2","p":[520.0,210.5,279.0],"f":1},{"n":"3x2","p":[520.0,82.5,221.0],"f":1},{"n":"3x2","p":[520.0,82.5,279.0],"f":1},{"n":"3x2","p":[-0.0,274.5,221.0],"f":0},{"n":"3x2","p":[-0.0,274.5,279.0],"f":0},{"n":"3x2","p":[-0.0,210.5,221.0],"f":0},{"n":"3x2","p":[-0.0,210.5,279.0],"f":0},{"n":"3x2","p":[-0.0,82.5,221.0],"f":0},{"n":"3x2","p":[-0.0,82.5,279.0],"f":0}],"sha":"d2a963c9d15c4b2e138617d7ea3fd48837610b73950986ddf7ed0eeca3b4c57f"},"123793":{"article":"123793","anchor":[0,915,250],"ref":520.0,"span":[520,670],"parts":[{"n":"Механизм Vento левый","p":[0.0,0.0,0.0],"f":0},{"n":"Механизм Vento прав черный","p":[520.0,0.0,0.0],"f":1},{"n":"Профиль","p":[38.0,863.362,227.073],"f":0,"length":444.0,"sign":1},{"n":"Рычаг VENTO левый","p":[25.5,242.046,0.0],"f":0},{"n":"Рычаг VENTO правый черный","p":[494.5,242.046,0.0],"f":1},{"n":"Рычаг VENTO центр черный","p":[251.0,2.94,0.0],"f":0.5},{"n":"3x2","p":[520.0,274.5,221.0],"f":1},{"n":"3x2","p":[520.0,274.5,279.0],"f":1},{"n":"3x2","p":[520.0,210.5,221.0],"f":1},{"n":"3x2","p":[520.0,210.5,279.0],"f":1},{"n":"3x2","p":[520.0,82.5,221.0],"f":1},{"n":"3x2","p":[520.0,82.5,279.0],"f":1},{"n":"3x2","p":[-0.0,274.5,221.0],"f":0},{"n":"3x2","p":[-0.0,274.5,279.0],"f":0},{"n":"3x2","p":[-0.0,210.5,221.0],"f":0},{"n":"3x2","p":[-0.0,210.5,279.0],"f":0},{"n":"3x2","p":[-0.0,82.5,221.0],"f":0},{"n":"3x2","p":[-0.0,82.5,279.0],"f":0}],"sha":"6b3b83b48a5711976c2563a08ccd08083779aef4c35c83d8f740d56d5b0d04d2"},"123800":{"article":"123800","anchor":[0,915,250],"ref":660.0,"span":[660,890],"parts":[{"n":"Механизм Vento левый белый","p":[0.0,0.0,0.0],"f":0},{"n":"Механизм Vento прав белый","p":[660.0,0.0,0.0],"f":1},{"n":"Профиль","p":[38.0,863.362,227.073],"f":0,"length":584.0,"sign":1},{"n":"Рычаг VENTO левый белый","p":[25.5,242.046,0.0],"f":0},{"n":"Рычаг VENTO правый белый","p":[634.5,242.046,0.0],"f":1},{"n":"Рычаг VENTO центр белый","p":[321.0,2.94,0.0],"f":0.5},{"n":"3x2","p":[660.0,274.5,221.0],"f":1},{"n":"3x2","p":[660.0,274.5,279.0],"f":1},{"n":"3x2","p":[660.0,210.5,221.0],"f":1},{"n":"3x2","p":[660.0,210.5,279.0],"f":1},{"n":"3x2","p":[660.0,82.5,221.0],"f":1},{"n":"3x2","p":[660.0,82.5,279.0],"f":1},{"n":"3x2","p":[-0.0,274.5,221.0],"f":0},{"n":"3x2","p":[-0.0,274.5,279.0],"f":0},{"n":"3x2","p":[-0.0,210.5,221.0],"f":0},{"n":"3x2","p":[-0.0,210.5,279.0],"f":0},{"n":"3x2","p":[-0.0,82.5,221.0],"f":0},{"n":"3x2","p":[-0.0,82.5,279.0],"f":0}],"sha":"cbd7d1a042aa977b8af06ac53acc00f1d9e0e1a2fcc484f53761f33629b7cebc"},"123797":{"article":"123797","anchor":[0,915,250],"ref":660.0,"span":[660,890],"parts":[{"n":"Механизм Vento левый графит","p":[0.0,0.0,0.0],"f":0},{"n":"Механизм Vento прав графит","p":[660.0,0.0,0.0],"f":1},{"n":"Профиль","p":[38.0,863.362,227.073],"f":0,"length":584.0,"sign":1},{"n":"Рычаг VENTO левый графит","p":[25.5,242.046,0.0],"f":0},{"n":"Рычаг VENTO правый графит","p":[634.5,242.046,0.0],"f":1},{"n":"Рычаг VENTO центр графит","p":[321.0,2.94,0.0],"f":0.5},{"n":"3x2","p":[660.0,274.5,221.0],"f":1},{"n":"3x2","p":[660.0,274.5,279.0],"f":1},{"n":"3x2","p":[660.0,210.5,221.0],"f":1},{"n":"3x2","p":[660.0,210.5,279.0],"f":1},{"n":"3x2","p":[660.0,82.5,221.0],"f":1},{"n":"3x2","p":[660.0,82.5,279.0],"f":1},{"n":"3x2","p":[-0.0,274.5,221.0],"f":0},{"n":"3x2","p":[-0.0,274.5,279.0],"f":0},{"n":"3x2","p":[-0.0,210.5,221.0],"f":0},{"n":"3x2","p":[-0.0,210.5,279.0],"f":0},{"n":"3x2","p":[-0.0,82.5,221.0],"f":0},{"n":"3x2","p":[-0.0,82.5,279.0],"f":0}],"sha":"7eb5895b7b24cee63722b198750bc584bc6d6fdc77e4f14af60a30254236475b"},"123794":{"article":"123794","anchor":[0,915,250],"ref":660.0,"span":[660,890],"parts":[{"n":"Механизм Vento левый","p":[0.0,0.0,0.0],"f":0},{"n":"Механизм Vento прав черный","p":[660.0,0.0,0.0],"f":1},{"n":"Профиль","p":[38.0,863.362,227.073],"f":0,"length":584.0,"sign":1},{"n":"Рычаг VENTO левый","p":[25.5,242.046,0.0],"f":0},{"n":"Рычаг VENTO правый черный","p":[634.5,242.046,0.0],"f":1},{"n":"Рычаг VENTO центр черный","p":[321.0,2.94,0.0],"f":0.5},{"n":"3x2","p":[660.0,274.5,221.0],"f":1},{"n":"3x2","p":[660.0,274.5,279.0],"f":1},{"n":"3x2","p":[660.0,210.5,221.0],"f":1},{"n":"3x2","p":[660.0,210.5,279.0],"f":1},{"n":"3x2","p":[660.0,82.5,221.0],"f":1},{"n":"3x2","p":[660.0,82.5,279.0],"f":1},{"n":"3x2","p":[-0.0,274.5,221.0],"f":0},{"n":"3x2","p":[-0.0,274.5,279.0],"f":0},{"n":"3x2","p":[-0.0,210.5,221.0],"f":0},{"n":"3x2","p":[-0.0,210.5,279.0],"f":0},{"n":"3x2","p":[-0.0,82.5,221.0],"f":0},{"n":"3x2","p":[-0.0,82.5,279.0],"f":0}],"sha":"b2ab791b6698b8cda9c235682b362bbbddb1ae8a331fcd4cbff9110d05a45581"},"123801":{"article":"123801","anchor":[0,915,250],"ref":890.0,"span":[890,1210],"parts":[{"n":"Механизм Vento левый белый","p":[0.0,0.0,0.0],"f":0},{"n":"Механизм Vento прав белый","p":[890.0,0.0,0.0],"f":1},{"n":"Профиль","p":[38.0,863.362,227.073],"f":0,"length":814.0,"sign":1},{"n":"Рычаг VENTO левый белый","p":[25.5,242.046,0.0],"f":0},{"n":"Рычаг VENTO правый белый","p":[864.5,242.046,0.0],"f":1},{"n":"Рычаг VENTO центр белый","p":[436.0,2.94,0.0],"f":0.5},{"n":"3x2","p":[890.0,274.5,221.0],"f":1},{"n":"3x2","p":[890.0,274.5,279.0],"f":1},{"n":"3x2","p":[890.0,210.5,221.0],"f":1},{"n":"3x2","p":[890.0,210.5,279.0],"f":1},{"n":"3x2","p":[890.0,82.5,221.0],"f":1},{"n":"3x2","p":[890.0,82.5,279.0],"f":1},{"n":"3x2","p":[-0.0,274.5,221.0],"f":0},{"n":"3x2","p":[-0.0,274.5,279.0],"f":0},{"n":"3x2","p":[-0.0,210.5,221.0],"f":0},{"n":"3x2","p":[-0.0,210.5,279.0],"f":0},{"n":"3x2","p":[-0.0,82.5,221.0],"f":0},{"n":"3x2","p":[-0.0,82.5,279.0],"f":0}],"sha":"256cf736830d6dc31e555fcb0a8b2870f1a5c1b1dbac797190517024e1d617fa"},"123798":{"article":"123798","anchor":[0,915,250],"ref":890.0,"span":[890,1210],"parts":[{"n":"Механизм Vento левый графит","p":[0.0,0.0,0.0],"f":0},{"n":"Механизм Vento прав графит","p":[890.0,0.0,0.0],"f":1},{"n":"Профиль","p":[38.0,863.362,227.073],"f":0,"length":814.0,"sign":1},{"n":"Рычаг VENTO левый графит","p":[25.5,242.046,0.0],"f":0},{"n":"Рычаг VENTO правый графит","p":[864.5,242.046,0.0],"f":1},{"n":"Рычаг VENTO центр графит","p":[436.0,2.94,0.0],"f":0.5},{"n":"3x2","p":[890.0,274.5,221.0],"f":1},{"n":"3x2","p":[890.0,274.5,279.0],"f":1},{"n":"3x2","p":[890.0,210.5,221.0],"f":1},{"n":"3x2","p":[890.0,210.5,279.0],"f":1},{"n":"3x2","p":[890.0,82.5,221.0],"f":1},{"n":"3x2","p":[890.0,82.5,279.0],"f":1},{"n":"3x2","p":[-0.0,274.5,221.0],"f":0},{"n":"3x2","p":[-0.0,274.5,279.0],"f":0},{"n":"3x2","p":[-0.0,210.5,221.0],"f":0},{"n":"3x2","p":[-0.0,210.5,279.0],"f":0},{"n":"3x2","p":[-0.0,82.5,221.0],"f":0},{"n":"3x2","p":[-0.0,82.5,279.0],"f":0}],"sha":"cfe7c24d6d796713ac46b1974b02b209a53ec866c00fa0c9361e171e28640c39"},"123795":{"article":"123795","anchor":[0,915,250],"ref":890.0,"span":[890,1210],"parts":[{"n":"Механизм Vento левый","p":[0.0,0.0,0.0],"f":0},{"n":"Механизм Vento прав черный","p":[890.0,0.0,0.0],"f":1},{"n":"Профиль","p":[38.0,863.362,227.073],"f":0,"length":814.0,"sign":1},{"n":"Рычаг VENTO левый","p":[25.5,242.046,0.0],"f":0},{"n":"Рычаг VENTO правый черный","p":[864.5,242.046,0.0],"f":1},{"n":"Рычаг VENTO центр черный","p":[436.0,2.94,0.0],"f":0.5},{"n":"3x2","p":[890.0,274.5,221.0],"f":1},{"n":"3x2","p":[890.0,274.5,279.0],"f":1},{"n":"3x2","p":[890.0,210.5,221.0],"f":1},{"n":"3x2","p":[890.0,210.5,279.0],"f":1},{"n":"3x2","p":[890.0,82.5,221.0],"f":1},{"n":"3x2","p":[890.0,82.5,279.0],"f":1},{"n":"3x2","p":[-0.0,274.5,221.0],"f":0},{"n":"3x2","p":[-0.0,274.5,279.0],"f":0},{"n":"3x2","p":[-0.0,210.5,221.0],"f":0},{"n":"3x2","p":[-0.0,210.5,279.0],"f":0},{"n":"3x2","p":[-0.0,82.5,221.0],"f":0},{"n":"3x2","p":[-0.0,82.5,279.0],"f":0}],"sha":"5f6e9ddbbf7794e27437131b40dd074b60ae8e9681ab131a8a8f10397042894e"},"113750-side":{"article":"113750","anchor":[0,0,0],"ref":300.0,"span":[50,1000],"parts":[{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-20.0,-0.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,0.0,-0.0],"f":1},{"n":"Держатель штанги","p":[300.0,0.0,0.0],"f":1},{"n":"Держатель штанги","p":[-0.0,0.0,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,0.0,-0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-20.0,-0.0],"f":0},{"n":"Штанга гардеробная FAME AKS","p":[5.0,-27.924,3.149],"f":0,"length":-290.0,"sign":-1}],"fix":{"Штанга гардеробная прямоуг. FAME L-3000 с демпфером, графит браш AKS\r113675":"Штанга гардеробная прямоуг. FAME L-1000 с демпфером, графит браш AKS\r113750"},"sha":"c327b7c9ecb36f82935e080807b3b526ecd2bdad695891e2941cb6705e2deb19"},"113750-top":{"article":"113750","anchor":[0,0,0],"ref":300.0,"span":[50,1000],"parts":[{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-24.0,0.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-11.5,0.0],"f":1},{"n":"Держатель штанги","p":[300.0,0.0,0.0],"f":1},{"n":"Держатель штанги","p":[0.0,0.0,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-11.5,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-24.0,0.0],"f":0},{"n":"5","p":[6.0,0.0,0.0],"f":0},{"n":"5","p":[294.0,0.0,-0.0],"f":1},{"n":"Штанга гардеробная FAME AKS","p":[4.5,-72.424,3.149],"f":0,"length":-291.0,"sign":-1}],"sha":"1d8c0b9f78e15c1af894d654457ae2647abe0bad3d0b6502ee13e5fc780a0790"},"113749-side":{"article":"113749","anchor":[0,0,0],"ref":300.0,"span":[50,1000],"parts":[{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-20.0,-0.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,0.0,-0.0],"f":1},{"n":"Держатель штанги","p":[300.0,0.0,0.0],"f":1},{"n":"Держатель штанги","p":[-0.0,0.0,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,0.0,-0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-20.0,-0.0],"f":0},{"n":"Штанга гардеробная FAME AKS","p":[5.0,-27.924,3.149],"f":0,"length":-290.0,"sign":-1}],"fix":{"Штанга гардеробная прямоуг. FAME L-3000 с демпфером, латунь браш AKS\r113674":"Штанга гардеробная прямоуг. FAME L-1000 с демпфером, латунь браш AKS\r113749"},"sha":"2fb910aa29329f5be4fb114915fb821889f6ef8f17d5302beb38a819bf0a7e46"},"113749-top":{"article":"113749","anchor":[0,0,0],"ref":300.0,"span":[50,1000],"parts":[{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-24.0,0.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-11.5,0.0],"f":1},{"n":"Держатель штанги","p":[300.0,0.0,0.0],"f":1},{"n":"Держатель штанги","p":[0.0,0.0,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-11.5,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-24.0,0.0],"f":0},{"n":"5","p":[6.0,0.0,0.0],"f":0},{"n":"5","p":[294.0,0.0,-0.0],"f":1},{"n":"Штанга гардеробная FAME AKS","p":[4.5,-72.424,3.149],"f":0,"length":-291.0,"sign":-1}],"sha":"8cfbd6476e53361cc7bf2ca3dbac0881e25661ad9e7e5a839fdd72c72630b1d5"},"113748-side":{"article":"113748","anchor":[0,0,0],"ref":300.0,"span":[50,1000],"parts":[{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-20.0,-0.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,0.0,-0.0],"f":1},{"n":"Держатель штанги","p":[300.0,0.0,0.0],"f":1},{"n":"Держатель штанги","p":[-0.0,0.0,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,0.0,-0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-20.0,-0.0],"f":0},{"n":"Штанга гардеробная FAME AKS","p":[5.0,-27.924,3.149],"f":0,"length":-290.0,"sign":-1}],"sha":"43fddab97527a52a850dfb6033f03122167088afa8ed91dcefc6da9fc86eb3c8"},"113748-top":{"article":"113748","anchor":[0,0,0],"ref":300.0,"span":[50,1000],"parts":[{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-24.0,0.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-11.5,0.0],"f":1},{"n":"Держатель штанги","p":[300.0,0.0,0.0],"f":1},{"n":"Держатель штанги","p":[0.0,0.0,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-11.5,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-24.0,0.0],"f":0},{"n":"5","p":[6.0,0.0,0.0],"f":0},{"n":"5","p":[294.0,0.0,-0.0],"f":1},{"n":"Штанга гардеробная FAME AKS","p":[4.5,-72.424,3.149],"f":0,"length":-291.0,"sign":-1}],"sha":"2f5dc2d0608f2e161769bd7ed3e9c870a4b11d6fd5f0896f96b3f9bd220b2739"},"113675-side":{"article":"113675","anchor":[0,0,0],"ref":300.0,"span":[50,3000],"parts":[{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-20.0,-0.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,0.0,-0.0],"f":1},{"n":"Держатель штанги","p":[300.0,0.0,0.0],"f":1},{"n":"Держатель штанги","p":[-0.0,0.0,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,0.0,-0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-20.0,-0.0],"f":0},{"n":"Штанга гардеробная FAME AKS","p":[5.0,-27.924,3.149],"f":0,"length":-290.0,"sign":-1}],"sha":"c327b7c9ecb36f82935e080807b3b526ecd2bdad695891e2941cb6705e2deb19"},"113675-top":{"article":"113675","anchor":[0,0,0],"ref":300.0,"span":[50,3000],"parts":[{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-24.0,0.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-11.5,0.0],"f":1},{"n":"Держатель штанги","p":[300.0,0.0,0.0],"f":1},{"n":"Держатель штанги","p":[0.0,0.0,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-11.5,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-24.0,0.0],"f":0},{"n":"5","p":[6.0,0.0,0.0],"f":0},{"n":"5","p":[294.0,0.0,-0.0],"f":1},{"n":"Штанга гардеробная FAME AKS","p":[4.5,-72.424,3.149],"f":0,"length":-291.0,"sign":-1},{"n":"5","p":[150.0,0.0,0.0],"f":0.5},{"n":"Держатель штанги проходной","p":[150.0,0.0,0.0],"f":0.5}],"sha":"e58ace1db2b114e789b88c5f5316316753f68de82b9b91e93625867405f7ec42"},"113674-side":{"article":"113674","anchor":[0,0,0],"ref":300.0,"span":[50,3000],"parts":[{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-20.0,-0.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,0.0,-0.0],"f":1},{"n":"Держатель штанги","p":[300.0,0.0,0.0],"f":1},{"n":"Держатель штанги","p":[-0.0,0.0,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,0.0,-0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-20.0,-0.0],"f":0},{"n":"Штанга гардеробная FAME AKS","p":[5.0,-27.924,3.149],"f":0,"length":-290.0,"sign":-1}],"sha":"2fb910aa29329f5be4fb114915fb821889f6ef8f17d5302beb38a819bf0a7e46"},"113674-top":{"article":"113674","anchor":[0,0,0],"ref":300.0,"span":[50,3000],"parts":[{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-24.0,0.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-11.5,0.0],"f":1},{"n":"Держатель штанги","p":[300.0,0.0,0.0],"f":1},{"n":"Держатель штанги","p":[0.0,0.0,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-11.5,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-24.0,0.0],"f":0},{"n":"5","p":[6.0,0.0,0.0],"f":0},{"n":"5","p":[294.0,0.0,-0.0],"f":1},{"n":"Штанга гардеробная FAME AKS","p":[4.5,-72.424,3.149],"f":0,"length":-291.0,"sign":-1},{"n":"5","p":[150.0,0.0,0.0],"f":0.5},{"n":"Держатель штанги проходной","p":[150.0,0.0,0.0],"f":0.5}],"sha":"21b363b1d6f386a600d0a821b9f59746958f9b9de0f37b8bfb8b762c2c28b6fa"},"113673-side":{"article":"113673","anchor":[0,0,0],"ref":300.0,"span":[50,3000],"parts":[{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-20.0,-0.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,0.0,-0.0],"f":1},{"n":"Держатель штанги","p":[300.0,0.0,0.0],"f":1},{"n":"Держатель штанги","p":[-0.0,0.0,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,0.0,-0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-20.0,-0.0],"f":0},{"n":"Штанга гардеробная FAME AKS","p":[5.0,-27.924,3.149],"f":0,"length":-290.0,"sign":-1}],"sha":"0e7748114642ab4d155d6056431624d96c1e2ea100c744f5cd15281fcc2ddc33"},"113673-top":{"article":"113673","anchor":[0,0,0],"ref":300.0,"span":[50,3000],"parts":[{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-24.0,0.0],"f":1},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[300.0,-11.5,0.0],"f":1},{"n":"Держатель штанги","p":[300.0,0.0,0.0],"f":1},{"n":"Держатель штанги","p":[0.0,0.0,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-11.5,0.0],"f":0},{"n":"Саморез универсальный 3,5*16 белый цинк (уп/1тыс.шт) AKS","p":[-0.0,-24.0,0.0],"f":0},{"n":"5","p":[6.0,0.0,0.0],"f":0},{"n":"5","p":[294.0,0.0,-0.0],"f":1},{"n":"Штанга гардеробная FAME AKS","p":[4.5,-72.424,3.149],"f":0,"length":-291.0,"sign":-1},{"n":"5","p":[150.0,0.0,0.0],"f":0.5},{"n":"Держатель штанги проходной","p":[150.0,0.0,0.0],"f":0.5}],"sha":"06766e6f8a74ad5a1dc5747561315a5927092153fecc5020ca2f0262226a8189"}};
Object.assign(WARDROBE_FITTING_SOURCES,{
  "kitchen-dryer-105172":{"article":"105172","sha":"8893c430bd367d03c07687edcb13b29fadf9cb55060e1f968fc11ea060446f66","anchor":[0,0,0],"ref":562,"opening":564,"clearWidth":564},
  "kitchen-dryer-105173":{"article":"105173","sha":"d61cfc6eb00e07082699314e78979db1abb1ba3953e7661c5445bacab923af54","anchor":[0,0,0],"ref":762,"opening":764,"clearWidth":764,"fix":{"Выдвижная корзина-сушка 800 NORWIG, графит AKS\r105175":"Выдвижная корзина-сушка 800 NORWIG, хром AKS\r105173"}},
  "kitchen-dryer-105174":{"article":"105174","sha":"de910c08c98bc5ca1f372fe67b146e8a919184fedf15c25e812e4a4c1495e1bb","anchor":[0,0,0],"ref":562,"opening":564,"clearWidth":564},
  "kitchen-dryer-105175":{"article":"105175","sha":"aa78dc499a82d4f9d7ba53003c716678f3c144ad9dd2b70d85d9a22b36acac49","anchor":[0,0,0],"ref":762,"opening":764,"clearWidth":764},
  "kitchen-dryer-113283":{"article":"113283","sha":"0250983cdf88eb9cd0f894286bda9b39c8dfdf6ab65cbe194874e49548e735c8","anchor":[0,0,0],"ref":662,"opening":664,"clearWidth":664},
  "kitchen-dryer-113285":{"article":"113285","sha":"a6fdc43e82842771b100fb5720ec6bc35ab697eb27538144d87091d70b517ef2","anchor":[0,0,0],"ref":662,"opening":664,"clearWidth":664},
  "kitchen-dryer-90619":{"article":"90619","sha":"302afe0b4071d5cafcce59df3c6a16664de8ee88b750efa1bdd6d8f959449488","anchor":[0,0,0],"ref":562,"opening":564,"clearWidth":564},
  "kitchen-dryer-90620":{"article":"90620","sha":"4e6d3a057fc4a148ef5e5fa65fb48f435baf48aa4dc20a63254ad51b377a5882","anchor":[0,0,0],"ref":762,"opening":764,"clearWidth":764},
  "kitchen-dryer-95550":{"article":"95550","sha":"8fefdf3cffe865beb9c809c45e6f6a20ec70eefb282dfc43b07ceb4c1ba839ac","anchor":[0,0,0],"ref":662,"opening":664,"clearWidth":664},
  "kitchen-dryer-95551":{"article":"95551","sha":"11f2383e88287f5363706b3d581802dec825687e415587cddcf49da747c072ce","anchor":[0,0,0],"ref":862,"opening":864,"clearWidth":864},
  "kitchen-105210":{"article":"105210","sha":"41b4411448b59e9a2dd8f184db7cc1f9651d7eddc92b80c0cb6029e4502b092f","anchor":[0,0,0],"clearWidth":264},
  "kitchen-114062":{"article":"114062","sha":"c065f5833da78d811d45336aa0667299f65c9639dd5e6d4265421066d0fb2bc8","anchor":[0,0,0],"ref":562,"opening":564,"clearWidth":564,"legacy":true},
  "kitchen-115611":{"article":"115611","sha":"87ba0ab5b11a44ad89646b2876a7f1e6f9a7040170c6ad9f944e3c43892fe5bd","anchor":[0,0,0],"ref":562,"opening":564,"clearWidth":564,"legacy":true},
  "kitchen-115610":{"article":"115610","sha":"c13f528d1cf41d9243a974511846874af1ebba78ba7da3d1a9eb8aedb21f9b76","anchor":[0,0,0],"ref":562,"opening":564,"clearWidth":564,"legacy":true},
  "kitchen-114063":{"article":"114063","sha":"cd76fb17ac89b226ded748a1bee31d7684e8f4290a253579b3d6e3da26b04b4f","anchor":[0,0,0],"ref":762,"opening":764,"clearWidth":764,"legacy":true},
  "kitchen-115622":{"article":"115622","sha":"b6ba32d294be2f7a3a488cd1fac5dfb771d75860b53b71fa5e119c28bb7d69bc","anchor":[0,0,0],"clearWidth":115},
  "kitchen-115623":{"article":"115623","sha":"d8aff5471f0f0b779155cc6d1bd522a75f7af9f61b0b99deea69f13c665eca64","anchor":[0,0,0],"clearWidth":115},
  "kitchen-112519":{"article":"112519","sha":"2198024e8fa4ff5b1ef5000d4c2eb755a72fb7df07c3f06467028a582a0f98e1","anchor":[0,0,0],"clearWidth":164},
  "kitchen-112520":{"article":"112520","sha":"9c78caef69d856f89b4def2ae02964da04198403866db4b24f29f94147fc744b","anchor":[0,0,0],"clearWidth":164},
  "kitchen-112521":{"article":"112521","sha":"e98fbd9a26fdde3e1dae5ab4e59031967898b5c731105d333a3f2ffcb7bd4e03","anchor":[0,0,0],"ref":263,"opening":264,"clearWidth":264},
  "kitchen-112522":{"article":"112522","sha":"355e752ab04a59876da1807d984f1c6a04314bc95e50e10a7535872f418004a1","anchor":[0,0,0],"ref":363,"opening":364,"clearWidth":364},
  "kitchen-122847":{"article":"122847","sha":"20f6f8133cedf65648b12dfa0de83c910dd598f7f21d49549b81d192ecac68c7","anchor":[0,0,0],"ref":318,"opening":314,"clearWidth":314},
  "kitchen-122848":{"article":"122848","sha":"6de92d63c0a9d208f163d5ab5970e9800e8b4e492a829f2e6e36f8277c8ee59b","anchor":[0,0,0],"ref":368,"opening":364,"clearWidth":364,"parts":[{"n":"Элемент Ведра 18л и 18л GEO X 400","p":[184,303,0],"move":[0,0,-2]}]},
  "kitchen-122849":{"article":"122849","sha":"6819747bdfa8ff66442703395c9f077ec6f941b2575879debca3edab4893047a","anchor":[0,0,0],"ref":418,"opening":414,"clearWidth":414},
  "kitchen-114064":{"article":"114064","sha":"b6ebafc279adb2da029f228030ef1314f0536ee1e5e0c23f1c90f101cb89f78f","anchor":[0,0,0],"clearWidth":115},
  "kitchen-114065":{"article":"114065","sha":"70267ad3e4f4e1f4e977b4e1726ee8fb7eb6446dc9e8406faeefb95820673af4","anchor":[0,0,0],"clearWidth":115},
  "kitchen-113504":{"article":"113504","sha":"02955fc20eb22f1117c66f221f101b52d947b66e25598e8ef62ca33ca16102c5","anchor":[0,0,0],"clearWidth":114},
  "kitchen-78758":{"article":"78758","sha":"2aeeec95e30e7212fe127a3b668c71af7fa530b4e6589461f5820f6feb651f54","anchor":[0,0,0],"clearWidth":114},
  "kitchen-113505":{"article":"113505","sha":"3db3f5f1309a1181b6d7d0b69839c4fa394a4ab14c6ccafecb96561f7bb98076","anchor":[0,0,0],"clearWidth":114},
  "kitchen-91153":{"article":"91153","sha":"19dd48a6a71f4dd10495094bd97792b209f20d0d8fc1d7f4c06724bfba04ee50","anchor":[0,0,0],"clearWidth":114},
  "kitchen-36027":{"article":"36027","sha":"a800bc5867635611ec4f1217aad3ad80e87842f18ec0728cb14cbd33d96677c7","anchor":[0,0,0],"clearWidth":114,"parts":[{"n":"Профиль","p":[2.958,42.059,-11],"move":[0.53,0,0]},{"n":"Профиль","p":[110.954,42.059,-11],"move":[-0.44,0,0]}]},
  "kitchen-113495-left":{"article":"113495","sha":"b25aa7be6ddf1311132cacb86530d1a185fe4fea11161e62ff43c97bae029261","anchor":[0,0,0],"clearWidth":114},
  "kitchen-113497-left":{"article":"113497","sha":"a64b584d8de478aa8f05fca1ae309c5189e5be49483f2ef8f0fa1596f3da8a05","anchor":[0,0,0],"fix":{"Выдвижная корзина-карго 150 крепл.боковое/универс. без доводчика, хром GRIDLI\r113495":"Выдвижная корзина-карго 150 крепл.боковое/универс. без доводчика, черный GRIDLI\r113497"},"clearWidth":114},
  "kitchen-113502-left":{"article":"113502","sha":"13b4898bbd25594c68d028fe4f24da7f3df160e924615b21435b6622137a9f4e","anchor":[0,0,0],"clearWidth":114},
  "kitchen-113499-left":{"article":"113499","sha":"2a576d35a7d63942fe4aee83d76661be064d8193531d7151c7c6d4a6293759e5","anchor":[0,0,0],"clearWidth":114},
  "kitchen-113495-right":{"article":"113495","sha":"53962b9138481918ac09c191f26106626b7d6204b66350c58ec4768f352f1a71","anchor":[0,0,0],"clearWidth":114},
  "kitchen-113497-right":{"article":"113497","sha":"84418fbbf5ae8a6cfeec5e6d34ccb7fbaa6bb2fae2776437535236a571e606dd","anchor":[0,0,0],"fix":{"Выдвижная корзина-карго 150 крепл.боковое/универс. без доводчика, хром GRIDLI\r113495":"Выдвижная корзина-карго 150 крепл.боковое/универс. без доводчика, черный GRIDLI\r113497"},"clearWidth":114},
  "kitchen-113502-right":{"article":"113502","sha":"750b3ad6aa8476a8f2940c3159b6fe1e50abb7c6bd8673bede88c03de4a5a7bc","anchor":[0,0,0],"clearWidth":114},
  "kitchen-113499-right":{"article":"113499","sha":"8445cb8ac8f096dfa6ce8dfffc5c02bd6f1f934324d85776a79b2d0ed4559115","anchor":[0,0,0],"clearWidth":114},
  "kitchen-114066":{"article":"114066","sha":"6fdbd142c952db2236b1070824db7ec1e6a1017c8ca2b6e44c481ccc6525137a","anchor":[0,0,0],"clearWidth":164},
  "kitchen-114067":{"article":"114067","sha":"e4300093004205a70d3e1aeb9eae0040a55a89fa12ed2e6abe2619240bf7b1c2","anchor":[0,0,0],"clearWidth":164},
  "kitchen-113506":{"article":"113506","sha":"717b595665dcaf57dac6b182f25701b703b4d352a625535b7e7e54dacb5fba58","anchor":[0,0,0],"clearWidth":164},
  "kitchen-85990":{"article":"85990","sha":"058117700d568fc1c936bcbbbb81813988f204e5c936b04380ae4ec36627b259","anchor":[0,0,0],"clearWidth":164},
  "kitchen-113507":{"article":"113507","sha":"5cf61820b884dc06d729fad357315e7fddc700939dccf4d0d5c769f70743c84c","anchor":[0,0,0],"clearWidth":164},
  "kitchen-91154":{"article":"91154","sha":"8b1c3804c0a8202cf50b9ceb8072ce3e1a18b10396d0233ad17160aa6208a21c","anchor":[0,0,0],"clearWidth":164},
  "kitchen-36028":{"article":"36028","sha":"bd98c857e5b4b475a1b55f2e69b33061bf9474283428388eee25c37f9cb77b23","anchor":[0,0,0],"clearWidth":164},
  "kitchen-113503-left":{"article":"113503","sha":"ec8d68feedeb9a93664a61f30e6eb2d7b771edbdbd697c5c5f63657012d32128","anchor":[0,0,0],"clearWidth":164},
  "kitchen-113501-left":{"article":"113501","sha":"47ab866b402ab4251216bcefa222b456f4ed2d161f1e80ae24ad9cdd3383787b","anchor":[0,0,0],"clearWidth":164},
  "kitchen-113496-left":{"article":"113496","sha":"89328e9e4a9ad4fe508c8bf324aad26b5b15df3e05eb4d606ba6ee765de5d763","anchor":[0,0,0],"clearWidth":164},
  "kitchen-113498-left":{"article":"113498","sha":"79aec2b97563b693c6741f0bdcc1b2e35ea252617fba742692849ea62ca99a00","anchor":[0,0,0],"fix":{"Выдвижная корзина-карго 200 крепл.боковое/универс. без доводчика, хром GRIDLI\r113496":"Выдвижная корзина-карго 200 крепл.боковое/универс. без доводчика, черный GRIDLI\r113498"},"clearWidth":164},
  "kitchen-113503-right":{"article":"113503","sha":"a304e807cd1eeb5399f5f20b5f80605184c963d6efebf038ddaef5b71d4882e2","anchor":[0,0,0],"clearWidth":164},
  "kitchen-113501-right":{"article":"113501","sha":"92805598d9d63d1df5ea009a220c3959d898c33f969bdd1d5d289a10fc62cafc","anchor":[0,0,0],"clearWidth":164},
  "kitchen-113496-right":{"article":"113496","sha":"6e5894cb3b0b866a073ed597f565c8d73a4836768c2d8960b32ef2e3354be30c","anchor":[0,0,0],"clearWidth":164},
  "kitchen-113498-right":{"article":"113498","sha":"ba4ff61a21552d4a1ba82d4e528be9c30862d9c85f772464feaf2db198ba7000","anchor":[0,0,0],"fix":{"Выдвижная корзина-карго 200 крепл.боковое/универс. без доводчика, хром GRIDLI\r113496":"Выдвижная корзина-карго 200 крепл.боковое/универс. без доводчика, черный GRIDLI\r113498"},"clearWidth":164},
  "kitchen-112512":{"article":"112512","sha":"4ac1d64eda09002111bddefa89c51bf13cd78a2255b695d957a729c4d98826fc","anchor":[0,0,0],"ref":263,"opening":264,"clearWidth":264},
  "kitchen-36029":{"article":"36029","sha":"7666cc311dd8a9480cfb52c2693e39c06b2fa98c751a3e81718144b5c8f8e067","anchor":[0,0,0],"clearWidth":264},
  "kitchen-112513":{"article":"112513","sha":"450512d73d234757fac36794ede52c245e4906f810a4b57ff9f24595d44e91b5","anchor":[0,0,0],"ref":363,"opening":364,"clearWidth":364},
  "kitchen-72261":{"article":"72261","sha":"a24f4ec0bbb3d3ab4c9915a25a92e13d6b31d06faeff39306e3a800b5b07d3d6","anchor":[0,0,0],"clearWidth":364}
});
const TALL_CARGO_SOURCES={
 '114070':{sha:'b89b7070c493571244215aa2b73a553c50986cf7232a8553984e214b48702710',x:131.5},
 '114071':{sha:'678545eebf9dae293a72bb695731c9466a518a12a373ee3299e1d6e93a3b5224',x:181.5},
 '115608':{sha:'1b598088d3e4d8bb26c0704c6015695ac222e843e259a0c1fa78479328d350cc',x:131.5},
 '115609':{sha:'9ceb2240e89795ec98ce68d96de66dc36dbc67f12b5ac4c9e763d2a04ddf6b37',x:181.5},
};
function placeTallCargo(obj,item,log){
 const rule=Object.prototype.hasOwnProperty.call(TALL_CARGO_SOURCES,item.article)&&TALL_CARGO_SOURCES[item.article];
 const opening=item.cargo_opening_mm,angle=item.rotation,zero={x:0,y:0,z:0};
 if(!rule||item.wardrobe_fitting!=='tall-cargo-'+item.article||rule.sha!==item.source_sha256||
   !Number.isInteger(opening)||opening<1920||opening>2250||![0,90,180,270].includes(angle)||
   !item.cargo_face_id||!item.host_blank_id||!item.joined_panel_id)
  throw Error('Не подтверждены комплект, фасад и размеры проёма колонны AKS.');
 obj.SetDefaultTransform();
 const parts=new Map(),templates=[];
 function inspect(parent){
   const list=asList(parent);
   for(let i=0;i<Number(list?.Count||0);i++){
     const child=childAt(list,i),name=String(child?.Name||'');
     if(name==='Направляющая верхняя'||name==='Направляющая нижняя')parts.set(name,child);
     if(name==='3x3'||name==='Крепление фасада')templates.push(child);
     if(child)inspect(child);
   }
 }
 inspect(obj);
 const bottom=parts.get('Направляющая нижняя'),top=parts.get('Направляющая верхняя'),anchor={x:rule.x,y:0,z:0};
 const endpoints=[bottom,top];
 const mountMatches=(height)=>endpoints.every((part,i)=>part&&
   distance(profilePoint(obj,part,zero),{...anchor,y:i*height})<.08);
 if(!mountMatches(1920)||templates.length!==20)throw Error('Не совпал монтажный шаблон исходной колонны '+item.article+'.');
 const points=templates.map(part=>profilePoint(obj,part,zero));
 if(opening!==1920){
  const list=asList(obj),size=getLocalSize(list);
  if(!elasticTransformation.ObjectIsElasticBlock(list)||!Number.isFinite(size.y))throw Error('БАЗИС не поддерживает регулировку высоты этой колонны.');
  elasticTransformation.ResizeObject(list,{x:size.x,y:size.y+opening-1920,z:size.z});
  if(typeof obj.Build==='function')obj.Build();
  if(!mountMatches(opening)||templates.some((part,i)=>{
   const at=points[i],expected={...at,y:at.y+(at.y>1823.502?opening-1920:0)};
   return distance(profilePoint(obj,part,zero),expected)>.08;
  }))throw Error('БАЗИС не подтвердил направляющие и присадку колонны '+item.article+'.');
 }
 placeByFrame(obj,null,item,log,anchor);
 log.push('Колонна '+item.article+' · направляющие '+opening+' мм · 16 точек присадки и 4 крепления фасада из FR3D.');
 return {materialChecks:[],profileChecks:[]};
}

Object.assign(WARDROBE_FITTING_SOURCES,{
  "dryer-113270":{"article":"113270","sha":"e774659688a890c60e23cca633ad08ea24113a7f26ca46306a30cae4cce86f1d","anchor":[184.0,0,140.0],"dryer":"MOUNT","opening":364,"pilots":8},
  "dryer-131229":{"article":"131229","sha":"52e6496f2866cb5d74657deab55aef52792dc0e434e8cfe0867b47dab928269d","anchor":[184.0,0,140.0],"dryer":"MOUNT","opening":364,"pilots":8},
  "dryer-113271":{"article":"113271","sha":"a1431b1686ab68e4c3059d957830322727fe6428fd29206e1f6e12012e7e5eff","anchor":[234.0,0,140.0],"dryer":"MOUNT","opening":464,"pilots":8},
  "dryer-131230":{"article":"131230","sha":"8236a46d8fbf98fb081d396f0ffb28284856403dccb2d633b5954abc8b12db6b","anchor":[234.0,0,140.0],"dryer":"MOUNT","opening":464,"pilots":8},
  "dryer-113272":{"article":"113272","sha":"3d61ba1c47533f822553de60493b8c85ae92cd9bb6deb76142f72de788437a50","anchor":[284.0,0,140.0],"dryer":"MOUNT","opening":564,"pilots":8},
  "dryer-122345":{"article":"122345","sha":"a08a6fbf311b5a862b33da18d58c1a683b5655236a328e32c10e62127bad2c2a","anchor":[284.0,0,140.0],"dryer":"MOUNT","opening":564,"pilots":8,"fix":{"Сушка для посуды 600 MOUNT, серый AKS\r122 345":"Сушка для посуды 600 MOUNT, серый AKS\r122345"}},
  "dryer-131231":{"article":"131231","sha":"6ea23281509d262479575d5d6a3c45c549e9d3da925909424db3ea0f93cd4b58","anchor":[284.0,0,140.0],"dryer":"MOUNT","opening":564,"pilots":8},
  "dryer-113273":{"article":"113273","sha":"c6c1a9f3227b1dba5472be25df009c6ae59b8a19b9f2b0b86ab748df40fb3082","anchor":[334.0,0,140.0],"dryer":"MOUNT","opening":664,"pilots":8},
  "dryer-122346":{"article":"122346","sha":"35873eb7b23011e7807f2b2793d395a39c8cd6a3a7eaf38e347ca4a8a7720c87","anchor":[334.0,0,140.0],"dryer":"MOUNT","opening":664,"pilots":8,"fix":{"Сушка для посуды 700 MOUNT, серый AKS\r122 346":"Сушка для посуды 700 MOUNT, серый AKS\r122346"}},
  "dryer-131232":{"article":"131232","sha":"aa01e4c7d38ff7919c9baf0a928994e8b64ae475bc55c94a1b2742e66ca9d4b8","anchor":[334.0,0,140.0],"dryer":"MOUNT","opening":664,"pilots":8},
  "dryer-113274":{"article":"113274","sha":"9dc055ddd6f30fbdbc5c5bc47cc2262e1f01af0ba1e765a6ac47f6f0aeef16ad","anchor":[384.0,0,140.0],"dryer":"MOUNT","opening":764,"pilots":8},
  "dryer-122347":{"article":"122347","sha":"d14460383215dffdf64951c1b2368df95469a27ff01e5734e218026c1d849740","anchor":[384.0,0,140.0],"dryer":"MOUNT","opening":764,"pilots":8,"fix":{"Сушка для посуды 800 MOUNT, серый AKS\r122 347":"Сушка для посуды 800 MOUNT, серый AKS\r122347"}},
  "dryer-131233":{"article":"131233","sha":"8781e6b9481cef02dd184056e2dfae78cb109bd9a0cf6cc75d23ae45fc3da098","anchor":[384.0,0,140.0],"dryer":"MOUNT","opening":764,"pilots":8},
  "dryer-113275":{"article":"113275","sha":"464e2fe91ed269bfa07063b703c4f1bdbbc2e90083209af7c186ebc30433f851","anchor":[434.0,0,140.0],"dryer":"MOUNT","opening":864,"pilots":8},
  "dryer-131234":{"article":"131234","sha":"facf19430ec0dc151794ef5f867aca336b1af4c2d152dbfe348386f5761e1413","anchor":[434.0,0,140.0],"dryer":"MOUNT","opening":864,"pilots":8},
  "dryer-123861":{"article":"123861","sha":"6cc9825ce2e4738d75ab1a960e2ef478974b0efced7ae4f6b301fae5356b0c22","anchor":[209.0,0,147.5],"dryer":"NORWIG","opening":414,"pilots":8},
  "dryer-64378":{"article":"64378","sha":"3e134e26d1c300dcfec0f593a9d656face7be4819ecf1af55fca19afca463dd7","anchor":[231.5,0,147.5],"dryer":"NORWIG","opening":464,"pilots":8},
  "dryer-59854":{"article":"59854","sha":"81e329f76b7a87d9cb5a452ca83be142f877d307a46329e8beba35759afcd81f","anchor":[281.5,0,147.5],"dryer":"NORWIG","opening":564,"pilots":8},
  "dryer-59856":{"article":"59856","sha":"e84aee076697a6adf294577af57c5fe3b70aeeb3b0feb0fbd062069605dbf238","anchor":[331.5,0,147.5],"dryer":"NORWIG","opening":664,"pilots":8},
  "dryer-59857":{"article":"59857","sha":"e72f3a0e252af0a6c83ca0641857936b44e7bdb3d21db325b18aa93f9f36c06b","anchor":[381.5,0,147.5],"dryer":"NORWIG","opening":764,"pilots":8},
  "dryer-64379":{"article":"64379","sha":"afbfbf23c692573deedf244fbb4506f90045fde31666d1c58336716e293318fb","anchor":[431.5,0,147.5],"dryer":"NORWIG","opening":864,"pilots":8},
  "dryer-73007":{"article":"73007","sha":"756344c0b5e96f4b651600403f13b14dee01d64eb64c0f3e3c36cb9bf78eda62","anchor":[481.0,0,-140.0],"dryer":"INOX","opening":964,"pilots":8},
  "dryer-39364":{"article":"39364","sha":"8d145fb64026413b7727e2f6aca6b80e511dcf4900612b659adff884d46eccb0","anchor":[231.0,0,-140.0],"dryer":"INOX","opening":464,"pilots":8},
  "dryer-38402":{"article":"38402","sha":"2ed3679601c90015f8682428ad070c792ea469e92ee41ecd2d75f6763a3e8ed0","anchor":[281.0,0,-140.0],"dryer":"INOX","opening":564,"pilots":8},
  "dryer-32516":{"article":"32516","sha":"e6c5e87b91602c2b9902c8b6af50b1cc1c55cc5b5a07c06c0879913b5142fc40","anchor":[331.0,0,-140.0],"dryer":"INOX","opening":664,"pilots":8},
  "dryer-50508":{"article":"50508","sha":"dc891ee500a521221f59f34058a39a2fbcde0074fa3904cc4154d028db45fe2e","anchor":[381.0,0,-140.0],"dryer":"INOX","opening":764,"pilots":8},
  "dryer-38602":{"article":"38602","sha":"bd55f51dc1225c16f8d8be57450b435dfbfeb58574730fa2a9e399d4ab7d46c7","anchor":[431.0,0,-140.0],"dryer":"INOX","opening":864,"pilots":8},
  "dryer-113246":{"article":"113246","sha":"c3517629089ea0b58511ed5b2cc564a4a7a09d10f2e5de6cfc838ce9684f28c2","anchor":[231.5,0,-147.5],"dryer":"HUGO","opening":464,"pilots":10},
  "dryer-113240":{"article":"113240","sha":"bb15f28278e0271349fd951369244a6dc2c9832490d8e3c020b251f8bc56129b","anchor":[231.5,0,-147.5],"dryer":"HUGO","opening":464,"pilots":10},
  "dryer-113231":{"article":"113231","sha":"2c8d1c124fa98db545e07311e76de5a7458d8f726daca42ae73301d481246164","anchor":[231.5,0,-147.5],"dryer":"HUGO","opening":464,"pilots":10},
  "dryer-113158":{"article":"113158","sha":"ceaba28e5cabf2fca7450e2d43506fd4903748f298245e07cdd56a03067cdcb2","anchor":[231.5,0,-137.5],"dryer":"GRIDLI","opening":464,"pilots":8},
  "dryer-43930":{"article":"43930","sha":"c98f4bf70c386700e1c34b248e41d36ba513042e4285bc30c3842deb1b7ce6dc","anchor":[231.5,0,-137.5],"dryer":"GRIDLI","opening":464,"pilots":8},
  "dryer-131333":{"article":"131333","sha":"9519f3c62f746e7b953e02226734237c814e9c98fe6fb8b62cf413d586798050","anchor":[231.5,0,-137.5],"dryer":"GRIDLI","opening":464,"pilots":8},
  "dryer-112527":{"article":"112527","sha":"ac33f8dfecdf34102aa144798a0bb89729cbd4b5ca252447df90f0834762b157","anchor":[284.0,0,-140.0],"dryer":"FOCUS","opening":564,"pilots":8,"fix":{"Сушка для посуды 600 FOCUS, графит PRIME by AKS\r112529":"Сушка для посуды 600 FOCUS, графит PRIME by AKS\r112527"}},
  "dryer-113247":{"article":"113247","sha":"121b92574a3d3032b13aeef6c7cdae0f2e2e689b6036e955b0c36f8e24169f54","anchor":[281.5,0,-147.5],"dryer":"HUGO","opening":564,"pilots":10},
  "dryer-113241":{"article":"113241","sha":"186930674176a66dd9f15134a18ba7004b97bc4af85be0ebe9da71dc0d93dfca","anchor":[281.5,0,-147.5],"dryer":"HUGO","opening":564,"pilots":10},
  "dryer-113233":{"article":"113233","sha":"45a7c4c67a9c69c9da1b34344090c526ffd5bb627495decc966eb441b0421d67","anchor":[281.5,0,-147.5],"dryer":"HUGO","opening":564,"pilots":10},
  "dryer-113162":{"article":"113162","sha":"5dec25dcd2b27d9f7a2b8745cd40ec4144712850ca7cfe5b3a6f386c71b29c0e","anchor":[281.5,0,-137.5],"dryer":"GRIDLI","opening":564,"pilots":8},
  "dryer-39007":{"article":"39007","sha":"6348e55ab7e6e3037a6ba278990f431b4d49fad5b2602117e30b9ef2edbf7754","anchor":[281.5,0,-137.5],"dryer":"GRIDLI","opening":564,"pilots":8},
  "dryer-131334":{"article":"131334","sha":"111ab6a73d6d7ee10fcc4386e67b7b6b91d43e0ae88ce2edb60ce67a79ea5ee6","anchor":[281.5,0,-137.5],"dryer":"GRIDLI","opening":564,"pilots":8},
  "dryer-112528":{"article":"112528","sha":"5b33c0d12d8c28ab4c7a0d9f1a68bc122253154fd1fcbe545ef51fad1d127fd2","anchor":[334.0,0,-140.0],"dryer":"FOCUS","opening":664,"pilots":8},
  "dryer-113262":{"article":"113262","sha":"15532c4f3fa18c706ff178a14b7f30e5912f25e41b9abda44fd86b25b5d673e2","anchor":[331.5,0,-147.5],"dryer":"HUGO","opening":664,"pilots":10},
  "dryer-113242":{"article":"113242","sha":"d006b07e0999229c5abd9383297a519902e7ba4d426e00e12dd2efd1a3d0c8b9","anchor":[331.5,0,-147.5],"dryer":"HUGO","opening":664,"pilots":10},
  "dryer-113237":{"article":"113237","sha":"af5df54d23721af046aca850586d008c0518981ded0033c40e88fd3db8b983a0","anchor":[331.5,0,-147.5],"dryer":"HUGO","opening":664,"pilots":10},
  "dryer-113164":{"article":"113164","sha":"80ea0a13ab210d4cecbb6949afa17aa77b05cf474eb0c2d1100571bf23903fd7","anchor":[331.5,0,-137.5],"dryer":"GRIDLI","opening":664,"pilots":8},
  "dryer-39012":{"article":"39012","sha":"3613306acc71aaf15ec585a275d6da4a8b985fcb1de519680236d79ae1f7d508","anchor":[331.5,0,-137.5],"dryer":"GRIDLI","opening":664,"pilots":8},
  "dryer-131336":{"article":"131336","sha":"49c0eeb3916b6850109c36c994e94cfe2724a54863c56f5d6bc99c1d85b6e256","anchor":[331.5,0,-137.5],"dryer":"GRIDLI","opening":664,"pilots":8},
  "dryer-112529":{"article":"112529","sha":"fceeaf5657334108d63dd557951da8e2b79051b667c526e69bbbbadc3947ea10","anchor":[384.0,0,-140.0],"dryer":"FOCUS","opening":764,"pilots":8},
  "dryer-113263":{"article":"113263","sha":"ad57762d95553efe725c45f18fe02d054af4e096e70a9ec49df6fb66cfda8fce","anchor":[381.5,0,-147.5],"dryer":"HUGO","opening":764,"pilots":10},
  "dryer-113243":{"article":"113243","sha":"3bb75a15f648b3cd0aa37f9e00f4610a14ad2479b24af3d34a41bd9d09b2e47d","anchor":[381.5,0,-147.5],"dryer":"HUGO","opening":764,"pilots":10},
  "dryer-113238":{"article":"113238","sha":"da2e95c16448075245e85ff7c65be32404356ea3f8c87bc61c50aada6ca7a602","anchor":[381.5,0,-147.5],"dryer":"HUGO","opening":764,"pilots":10},
  "dryer-113166":{"article":"113166","sha":"484bccc9f5cb2ae78416013e88ca66a5bcbed8296ce652d5810c40f58c99150e","anchor":[381.5,0,-137.5],"dryer":"GRIDLI","opening":764,"pilots":8},
  "dryer-39013":{"article":"39013","sha":"b81f263805d1525dfb290d5d05e44e093ad02cd5779784b371fcfada7cec2387","anchor":[381.5,0,-137.5],"dryer":"GRIDLI","opening":764,"pilots":8},
  "dryer-131337":{"article":"131337","sha":"1bbadc1534e1e40a47869cd174ce51981cdad3179950cdabd3afd68743af7793","anchor":[381.5,0,-137.5],"dryer":"GRIDLI","opening":764,"pilots":8},
  "dryer-112530":{"article":"112530","sha":"59d7d8d1ad4fadf853396ba271206648c9cfb7561fa243858d27dd2ab85c1a0f","anchor":[434.0,0,-140.0],"dryer":"FOCUS","opening":864,"pilots":8,"fix":{"Сушка для посуды 900 FOCUS, графит PRIME by AKS\r112529":"Сушка для посуды 900 FOCUS, графит PRIME by AKS\r112530"}},
  "dryer-113264":{"article":"113264","sha":"a00a2214674e071657e17b94bc8ca060875324fa26ae0bafc842bebea4ef53eb","anchor":[431.5,0,-147.5],"dryer":"HUGO","opening":864,"pilots":10},
  "dryer-113245":{"article":"113245","sha":"9b77547b079066bcf29973266705b2a0c0b9ecf7a53d295f548cbc7c520062a0","anchor":[431.5,0,-147.5],"dryer":"HUGO","opening":864,"pilots":10},
  "dryer-113239":{"article":"113239","sha":"71b7ba75d9d94996fc16a4e2c09e1023fcae7c5d653fc4423ccd13d48dfa66cc","anchor":[431.5,0,-147.5],"dryer":"HUGO","opening":864,"pilots":10},
  "dryer-113169":{"article":"113169","sha":"2effd0044808d70cb63e1a1c983d4a01fcd733321027070c1e9cd7ba9e18e058","anchor":[431.5,0,-137.5],"dryer":"GRIDLI","opening":864,"pilots":8},
  "dryer-39014":{"article":"39014","sha":"81982f2a7977ad6ea407ba277e0aa7eab868bf3050e2c403ac9b20295b269b75","anchor":[431.5,0,-137.5],"dryer":"GRIDLI","opening":864,"pilots":8},
  "dryer-131338":{"article":"131338","sha":"2dd80faeb690a0116f07be04df3944c5da6aaa792a7c38c3b50da0374026fd93","anchor":[431.5,0,-137.5],"dryer":"GRIDLI","opening":864,"pilots":8}
});

// Donors are registered about the centre of their two rows of side pilots.
// Adapt side hardware without stretching the rack or altering its pitch.
// Cabinet pairs are rigid. Only the right hand subassembly moves when the
// opening changes. Keep each mounting plate, hook and hole in its own frame.
Object.assign(WARDROBE_FITTING_SOURCES,{
 "hanger-63467": {
  "article": "63467",
  "sha": "f58611e6dadc30713ad9282eea4af47d40c5d729939883a025dd45135c63b1fb",
  "ref": 1000,
  "anchor": [
   0,
   0,
   0
  ],
  "hanger": true
 },
 "hanger-66754": {
  "article": "66754",
  "sha": "4eaf3fbd95a960ba8bf2ca858808f1e8f2dfa68b70d88250916c83ded926ecd0",
  "ref": 200,
  "anchor": [
   0,
   0,
   0
  ],
  "hanger": true
 },
 "hanger-73641": {
  "article": "73641",
  "sha": "32a59adaec3baa453c5f1d4b2cef39ebd9d009426c46baa9c112ed2727a88b05",
  "ref": 200,
  "anchor": [
   0,
   0,
   0
  ],
  "hanger": true
 },
 "hanger-84457": {
  "article": "84457",
  "sha": "206a616b8fef05234a75fd5c441b77c37d7073160cfba040bbc64cdd7dfb8639",
  "ref": 100,
  "anchor": [
   0,
   0,
   0
  ],
  "hanger": true
 },
 "hanger-105590": {
  "article": "105590",
  "sha": "9f2f221a2be8282c516b628b1329bf0a2be7d7e2382f1691172994e63892c989",
  "ref": 200,
  "anchor": [
   0,
   0,
   0
  ],
  "hanger": true
 },
 "hanger-116404": {
  "article": "116404",
  "sha": "d5dc81772d3501fd187365fd3b37a2ef0106890a3680fce556c6ab2343235eda",
  "ref": 200,
  "anchor": [
   0,
   0,
   0
  ],
  "hanger": true
 },
 "hanger-117919": {
  "article": "117919",
  "sha": "649cf15fab9dd4a4cd21c69f6672065baf3f31f6094e6024d7fb93b507004b49",
  "ref": 200,
  "anchor": [
   0,
   0,
   0
  ],
  "hanger": true
 },
 "hanger-123813": {
  "article": "123813",
  "sha": "2f0b85e8fc067a05aac08ae39dd067b0e73b794549d153cccfe89eab3ed48a4e",
  "ref": 1000,
  "anchor": [
   0,
   0,
   0
  ],
  "hanger": true
 },
 "hanger-123814": {
  "article": "123814",
  "sha": "520bc49c3bc3a56b46c8511bfb4973cd8a755a96a79fa87f0298ca9cac8d472f",
  "ref": 1000,
  "anchor": [
   0,
   0,
   0
  ],
  "hanger": true
 },
 "hanger-126028": {
  "article": "126028",
  "sha": "01856774df4df6d4845ef89de2a99918d9d3fa41b301d5e0f9653f2e986995c6",
  "ref": 1000,
  "anchor": [
   0,
   0,
   0
  ],
  "hanger": true
 },
 "hanger-126029": {
  "article": "126029",
  "sha": "bd4135368905664a27aafee7333f4437a204e27db2832e4d2fb5e68676961f20",
  "ref": 1000,
  "anchor": [
   0,
   0,
   0
  ],
  "hanger": true
 },
 "hanger-126030": {
  "article": "126030",
  "sha": "512ea85b485427cf188767059c68f7235bfcf95a03bf534b7c43a9713a505c65",
  "ref": 1000,
  "anchor": [
   0,
   0,
   0
  ],
  "hanger": true
 },
 "hanger-126032": {
  "article": "126032",
  "sha": "d9be668a9509c3e8463a23ac4e116ec3131e7ccc729ccdaddce8c46e200b84fd",
  "ref": 1000,
  "anchor": [
   0,
   0,
   0
  ],
  "hanger": true
 }
});
// AKS 123728, dimensions in mm. Both pieces face the same wall. Coordinates
// are relative to the pair's mounting origin, before the cabinet is rotated.
// Hook seats are measured in the matching AKS fragments (left/right pair).
function aksRailPair(article,span,wallDistance){
 const seat=({
  '63467':[20.32,-4.5], '123813':[28.2,6.04], '123814':[28.2,6.04],
  '126030':[23.32,-.5], '126032':[23.32,-.5], '126028':[16,8.5], '126029':[16.02,8]
 })[article];
 if(!Array.isArray(seat)||!Number.isFinite(span)||span<116||!Number.isFinite(wallDistance))
  throw Error('Проверьте ширину корпуса и артикул навесов для шины AKS 123728.');
 // Use the rear edge of a recessed back. For overlay backs allow for the
 // projection of the supplied hook. The wall plate itself never stretches.
 const z=-Math.max(wallDistance,seat[1]);
 return [0,span-58].map((x,i)=>({article:'123728',side:i?'right':'left',
  size_mm:[58,30,7.5],thickness_mm:2,origin_mm:{x,y:-27-seat[0],z}}));
}
// Plate face, folded web (extruded along X) and lip with 3 mm end stops.
// The two slots are 17.5 x 5 mm. All openings are in the metal only.
function aksRailSections(){
 return [
  {at:[0,0,0],length:2,outline:[[0,0],[58,0],[58,15],[0,15]],
   openings:[[4.5,22],[26.5,31.5],[36,53.5]]},
  {at:[0,0,7.5],length:58,across:true,outline:[[7.5,15],[5.5,15],[0,16],[0,18.5],[2,18.5],[2,17.65],[7.5,16.65]]},
  {at:[0,0,5.5],length:2,outline:[[0,18.5],[58,18.5],[58,30],[55,30],[55,27],[3,27],[3,30],[0,30]]}
 ];
}
// An assembly is one purchased fitting, not three stock lengths or panels.
// All pieces are created inside the loaded pair, so an import rollback also
// removes them. The 3D cabinet drilling remains in the untouched AKS fragment.
function checkHangerRail({root,assembly,parts,origin}){
 const zero={x:0,y:0,z:0};
 if(asList(assembly).Count!==3||distance(profilePoint(root,assembly,zero),origin)>.05)
  throw Error('Не подтверждено положение монтажной шины AKS 123728.');
 for(const {body,section:s} of parts){
  const [x,y,z]=s.at,tip={x:x+(s.across?s.length:0),y,z:z+(s.across?0:s.length)};
  if(Math.abs(Number(body.Thickness)-s.length)>.01||
     distance(profilePoint(assembly,body,zero),{x,y,z})>.05||
     distance(profilePoint(assembly,body,{x:0,y:0,z:s.length}),tip)>.05||
     (body.TriListsCount!=null&&Number(body.TriListsCount)<1))
   throw Error('БАЗИС не подтвердил профиль монтажной шины AKS 123728.');
 }
}
function makeRailSection(assembly,section,index){
 const body=objects3d.NewExtrusionBody(section.across?7.5:58,30,section.length,asList(assembly));
 body.SetDefaultTransform();
 body.Name=['Основание','Изгиб','Зацеп с ограничителями'][index];
 body.MaterialName='Сталь · белый цинк';
 const contour=body.Contour,outline=section.outline;
 contour.Clear();
 for(let i=0;i<outline.length;i++)contour.AddLine(...outline[i],...outline[(i+1)%outline.length]);
 const pt=(x,y)=>({x,y,z:0});
 for(const [a,b] of section.openings||[]){
  const left=a+2.5,right=b-2.5;
  if(left===right){contour.AddCircle(left,9.5,2.5);continue;}
  contour.AddLine(left,12,right,12);
  contour.AddArc3(pt(right,12),pt(b,9.5),pt(right,7));
  contour.AddLine(right,7,left,7);
  contour.AddArc3(pt(left,7),pt(a,9.5),pt(left,12));
 }
 body.Build();
 if(section.across)body.OrientGCS({x:1,y:0,z:0},{x:0,y:1,z:0});
 const [x,y,z]=section.at;
 z1Translate(body,assembly,{x,y,z});
 return {body,section};
}
function addHangerRails(root,item,host,log){
 if(item.hanger_rail==null&&item.hanger_rails==null)return [];
 if(item.hanger_rail!=='123728'||item.fitting_id!=='cabinet-hanger'||!host?.target||
  host.blank_item_id!==item.host_blank_id||host.rotation!==item.rotation||host.blank?.axis!=='side')
  throw Error('Не найдена левая боковина для монтажных шин AKS 123728.');
 // 9.9.74 and 9.9.75 exports already contain the rail SKU. Reconstruct the
 // mounting plane from the cabinet even when the explicit pair is absent.
 const dx=item.position.x-host.position.x,dz=item.position.z-host.position.z;
 const distanceToBack=host.target.depth/2+[dz,-dx,-dz,dx][item.rotation/90];
 const plan=aksRailPair(item.article,item.span_mm,distanceToBack);
 if(item.hanger_rails!=null&&(!Array.isArray(item.hanger_rails)||item.hanger_rails.length!==2||
  plan.some((p,i)=>{
   const q=item.hanger_rails[i];
   return q?.article!==p.article||q.side!==p.side||q.thickness_mm!==2||
    String(q.size_mm)!==String(p.size_mm)||distance(vector(q.origin_mm,'rail'),p.origin_mm)>.05;
  })))throw Error('Размеры или положение шин AKS 123728 не совпали с корпусом.');
 const checks=plan.map(p=>{
  const assembly=objects3d.NewAssembly('Шина для навесов L=58 мм (2 мм) тип 2, AKS\r123728',asList(root));
  assembly.SetDefaultTransform();
  const parts=aksRailSections().map((s,i)=>makeRailSection(assembly,s,i));
  if(typeof assembly.Build==='function')assembly.Build();
  z1Translate(assembly,root,p.origin_mm);
  return {root,assembly,parts,origin:p.origin_mm};
 });
 if(typeof root.Build==='function')root.Build();
 checks.forEach(checkHangerRail);
 log.push('Шины AKS 123728 · две покупные планки 58 × 30 мм · проём '+item.span_mm+' мм.');
 return checks;
}
function fitCabinetHanger(root,item,rule,log){
 const span=item.span_mm,ref=rule.ref,delta=span-ref,zero={x:0,y:0,z:0};
 if(item.fitting_id!=='cabinet-hanger'||!Number.isFinite(span)||span<120||span>2400||
    !item.host_blank_id||!item.joined_panel_id||!item.back_blank_id)
   throw Error('Для навесов AKS нужны обе боковины и задняя стенка одного корпуса.');
 const moves=[],markers=[],frames=[];
 function inspect(parent){
   const list=asList(parent);
   for(let i=0;i<Number(list?.Count||0);i++){
     const part=childAt(list,i);if(!part)throw Error('Не прочитан фрагмент навесов AKS.');
     if(isServiceFrame(part)){frames.push(part);continue;}
     const children=asList(part);
     if(Number(children?.Count||0)>0){inspect(part);continue;}
     const name=String(part.Name||'').split('\r')[0];
     if(!/навес|профиль|планка|саморез|^(?:Отверстие )?\d+[xх]\d+$/i.test(name))continue;
     const at=profilePoint(root,part,zero),right=at.x>ref/2;
     if(/^2[xх]2$/i.test(name))markers.push({part,right});
     moves.push({part,right,point:{x:at.x+(right?delta:0),y:at.y,z:at.z}});
   }
 }
 inspect(root);
 if(!moves.some(m=>m.right)||!moves.some(m=>!m.right))throw Error('Не найдена левая или правая часть навеса '+item.article+'.');
 const pilot=item.article==='63467'?[5,13]:['123813','123814'].includes(item.article)?[3,2]:null;
 if(pilot){
  if(markers.length!==4||markers.filter(m=>m.right).length!==2)throw Error('Нужны четыре направляющих отверстия AKS '+item.article+'.');
  for(const {part} of markers){
   const list=part.Holes,h=list?.[0]??list?.Items?.[0];
   if(!h||Number(list.Count)!==1)throw Error('В исходном навесе нет сверления.');
   historyOperations.RegisterObjectChanging(part);
   h.Diameter=pilot[0];h.Depth=pilot[1];
   if(typeof part.Build==='function')part.Build();
   if(Math.abs(h.Diameter-pilot[0])>.01||Math.abs(h.Depth-pilot[1])>.01)
    throw Error('БАЗИС не подтвердил отверстия навеса '+item.article+'.');
  }
 }
 for(const {part,right,point} of moves){
   if(!right||!delta)continue;
   const dest=root.ToGlobal(point),before=part.ToGlobal(zero);
   historyOperations.RegisterObjectChanging(part);
   part.TranslateGCS({x:dest.x-before.x,y:dest.y-before.y,z:dest.z-before.z});
 }
 for(const frame of frames){
   if(Math.abs(frame.Width-ref)>.1)continue;
   historyOperations.RegisterObjectChanging(frame);frame.Width=span;
   if(typeof frame.Build==='function')frame.Build();
 }
 if(typeof root.Build==='function')root.Build();
 for(const {part,point} of moves)if(distance(profilePoint(root,part,zero),point)>.1)
   throw Error('Крепление навеса '+item.article+' не совпало с боковиной.');
 log.push('Навесы AKS '+item.article+' · ширина между точками установки '+span+' мм');
}
function hangerWindows(panel,blank,W,L,T){
 if(!blank.hanger_windows)return;
 const rows=blank.hanger_windows;
 if(blank.axis!=='back'||T!==3||!Array.isArray(rows)||rows.length!==2)throw Error('Проверьте ХДФ для навесов.');
 // On the back blank local X runs from top to bottom and Y from left to right.
 for(const {x,y,w,h,r} of rows){
   const a=W-y,b=x;
   if(![x,y].every(Number.isFinite))throw Error('Неверные координаты выреза ХДФ.');
   if(r){
    if(![2.5,12.5].includes(r)||a<=r||b<=r||a+r>=W||b+r>=L)throw Error('Отверстие навеса за пределами ХДФ.');
    for(const sign of [-1,1])panel.Contour.AddArc3({x:a+sign*r,y:b,z:0},{x:a,y:b+sign*r,z:0},{x:a-sign*r,y:b,z:0});
   }else{
    if(![w,h].every(Number.isFinite)||w<=0||h<=0||w>40||h>70||a-h<=0||a>=W||b<=0||b+w>=L)
      throw Error('Окно под навес выходит за пределы ХДФ.');
    const points=[[a-h,b],[a-h,b+w],[a,b+w],[a,b]];
    points.forEach(([u,v],i)=>panel.Contour.AddLine(u,v,...points[(i+1)%4]));
   }
 }
}

function fitWallDryer(obj,item,rule){
  const half=rule.anchor[0],opening=rule.opening,delta=opening/2-half;
  const extend=rule.dryer==='NORWIG'?(item.dryer_depth_mm-295)/2:0;
  if(item.span_mm!==opening||!Number.isFinite(extend)||extend< -10||extend>15)
    throw Error('Размеры шкафа не подходят для сушки '+item.article+'.');
  const zero={x:0,y:0,z:0},checks=[],moves=[];
  function inspect(parent){
    const list=asList(parent);
    for(let i=0;i<Number(list?.Count||0);i++){
      const child=childAt(list,i),name=String(child.Name||'').split('\r')[0];
      const hole=/^(?:Отверстие )?\d+[xх]\d+$/.test(name);
      const side=hole||/^Крепление /.test(name)||(rule.dryer==='MOUNT'&&name==='Держатель')||
         (rule.dryer==='INOX'&&name==='Вращение');
      const dz=name==='front'?extend:name==='back'?-extend:0;
      if(side||dz){
        const at=profilePoint(obj,child,zero);
        // INOX 500 has a 462 mm frame and holders. Only the two lower right
        // pilot origins are at 465 mm. Register them to the same face as their holders.
        const correct=rule.article==='39364'&&hole&&Math.abs(at.x-465)<.08&&Math.abs(at.y-37)<.08;
        const point={x:(correct?462:at.x)+(side?(at.x>half?delta:-delta):0),y:at.y,z:at.z+dz};
        if(hole)checks.push({child,point});
        moves.push({child,point});
      }
      inspect(child);
    }
  }
  inspect(obj);
  if(checks.length!==rule.pilots||checks.some(({point})=>Math.abs(Math.abs(point.x-half)-opening/2)>.08))
    throw Error('Не совпала разметка боковин сушки '+item.article+'.');
  for(const {child,point} of moves){
    const dest=obj.ToGlobal(point),before=child.ToGlobal(zero);
    const shift={x:dest.x-before.x,y:dest.y-before.y,z:dest.z-before.z};
    if(Math.hypot(shift.x,shift.y,shift.z)>.001){
      historyOperations.RegisterObjectChanging(child);child.TranslateGCS(shift);
    }
  }
  if(typeof obj.Build==='function')obj.Build();
  if(checks.some(({child,point})=>distance(profilePoint(obj,child,zero),point)>.08))
    throw Error('БАЗИС не подтвердил привязку сушки к боковинам.');
}

// The Slimbox donor is a front plane (depth zero). Its runners extend behind it.
// Only stretch in X. Keep all Y/Z drill coordinates of the pinned fragments.
const SINK_RUNNERS={"dba2b4ce58c8f1250d8412a65cf5bddb5f46bf88e8267ac3ee3a92648205beac":{"source":"LEGRABOX_pure_C под мойку с планкой, L=450_белый.fr3d","folder":"LEGRABOX_pure_C под мойку с планкой_BLUMOTION_белый","frame":[450,195,10],"kind":"strip","finish":"white","length":450,"code":"strip-white-450","parts":["base","left-rear","right-rear","bridge"]},"1919c898cd15bcaa6452fc2ad92b75aae6a177a903f1ef63550a1fcd3c56e672":{"source":"LEGRABOX_pure_C под мойку с планкой, L=500_белый.fr3d","folder":"LEGRABOX_pure_C под мойку с планкой_BLUMOTION_белый","frame":[450,195,10],"kind":"strip","finish":"white","length":500,"code":"strip-white-500","parts":["left-rear","base","right-rear","bridge"]},"ca759aafdb1afadff5d27dd2aa99fdae5af067821a31706e68d41320c1aad79a":{"source":"LEGRABOX_pure_C под мойку с планкой, L=500_черный.fr3d","folder":"LEGRABOX_pure_C под мойку с планкой_BLUMOTION_Карбон черный","frame":[450,195,10],"kind":"strip","finish":"black","length":500,"code":"strip-black-500","parts":["bridge","right-rear","base","left-rear"]},"3e2c1c7e97a2823cc392ab960c15cbbd48ab9bac28eb4ddd386deb92017ef45a":{"source":"LEGRABOX_pure_C под мойку с планкой, L=450_серый ОРИОН.fr3d","folder":"LEGRABOX_pure_C под мойку с планкой_BLUMOTION_серый ОРИОН","frame":[450,195,10],"kind":"strip","finish":"grey","length":450,"code":"strip-grey-450","parts":["left-rear","base","right-rear","bridge"]},"f7bd37a731eec9a66e9918b2c219e33632e34e24c5077c88ab39c76ada25a887":{"source":"LEGRABOX_pure_C под мойку с планкой, L=500_серый ОРИОН.fr3d","folder":"LEGRABOX_pure_C под мойку с планкой_BLUMOTION_серый ОРИОН","frame":[450,195,10],"kind":"strip","finish":"grey","length":500,"code":"strip-grey-500","parts":["left-rear","base","right-rear","bridge"]},"ae0c111808e83a71eff443eecad91405aa2608b1baa69295d25bb0785daed309":{"source":"LEGRABOX_pure_C под мойку, L=450_белый.fr3d","folder":"LEGRABOX_pure_C под мойку_BLUMOTION_белый","frame":[450,195,10],"kind":"c","finish":"white","length":450,"code":"c-white-450","parts":["left-bottom","left-rear","right-bottom","right-rear"]},"8dbbbff01ccc72c10f30c139b30964716e3abdb86819195a48d17713a910d538":{"source":"LEGRABOX_pure_C под мойку, L=500_белый.fr3d","folder":"LEGRABOX_pure_C под мойку_BLUMOTION_белый","frame":[450,195,10],"kind":"c","finish":"white","length":500,"code":"c-white-500","parts":["left-bottom","left-rear","right-bottom","right-rear"]},"4eabda47da20052a26067b52c4c8008a20bcc47e67cb54654e57bd3c102723f9":{"source":"LEGRABOX_pure_C под мойку, L=450_черный.fr3d","folder":"LEGRABOX_pure_C под мойку_BLUMOTION_Карбон черный","frame":[450,195,10],"kind":"c","finish":"black","length":450,"code":"c-black-450","parts":["right-rear","right-bottom","left-rear","left-bottom"]},"3436547369460a5856f1a3c3da14311328c2ebc500352ff4581d2470fd596fc1":{"source":"LEGRABOX_pure_C под мойку, L=500_черный.fr3d","folder":"LEGRABOX_pure_C под мойку_BLUMOTION_Карбон черный","frame":[450,195,10],"kind":"c","finish":"black","length":500,"code":"c-black-500","parts":["right-rear","right-bottom","left-rear","left-bottom"]},"79fe7d063e9c454fc5ae74f9a297cb079eb252c8ee436c371c96130bf8c7ff35":{"source":"LEGRABOX_pure_C под мойку, L=450_серый ОРИОН.fr3d","folder":"LEGRABOX_pure_C под мойку_BLUMOTION_серый ОРИОН","frame":[450,195,10],"kind":"c","finish":"grey","length":450,"code":"c-grey-450","parts":["left-bottom","left-rear","right-bottom","right-rear"]},"d1474b6bd1b8af684b949e66f31bfff7077a1e6cb1545f2b40778b888b4a3956":{"source":"LEGRABOX_pure_C под мойку, L=500_серый ОРИОН.fr3d","folder":"LEGRABOX_pure_C под мойку_BLUMOTION_серый ОРИОН","frame":[450,195,10],"kind":"c","finish":"grey","length":500,"code":"c-grey-500","parts":["left-bottom","left-rear","right-bottom","right-rear"]},"501fbc5f9f15896535988f3708a68b87d2473787d7118221dc28ebfb4011771e":{"source":"LEGRABOX_pure_M, L=350_белый.fr3d","folder":"LEGRABOX_pure_M_BLUMOTION_белый","frame":[160,109,10],"kind":"m","finish":"white","length":350,"slice":[8396,3313,1748385,3460561,"9b9df71e1bd4702e766bdb757c2778ad64ec6a53b3b2876c36f8587ba3369aaa"],"code":"m-white-350","parts":["bottom","rear"]},"f5f1a5530924c2953f0319a7929da595526a50dcd5a6913c0132125316e19b7b":{"source":"LEGRABOX_pure_M, L=400_белый.fr3d","folder":"LEGRABOX_pure_M_BLUMOTION_белый","frame":[160,109,10],"kind":"m","finish":"white","length":400,"slice":[8241,3313,1751073,3463697,"8a226b617ae883481a73142cff7e8b4391c2dd039fd461130abbff508b712214"],"code":"m-white-400","parts":["bottom","rear"]},"e3c3d2057b52169e355d0cea1f7a1ea8fca685afdc3bef9ef5bbfa83aee3413c":{"source":"LEGRABOX_pure_M, L=450_белый.fr3d","folder":"LEGRABOX_pure_M_BLUMOTION_белый","frame":[160,109,10],"kind":"m","finish":"white","length":450,"slice":[7926,3313,1857137,3567521,"49ff5ccec1df576938252bd6c236998efd36c1df6aab93d47168269c8134b243"],"code":"m-white-450","parts":["bottom","rear"]},"10ddccb6cc1407cf9ca822602e1da9b91140128a450fc908bb3d3aa824f0c50b":{"source":"LEGRABOX_pure_M, L=500_белый(ПРОМ. УПАКОВКА).fr3d","folder":"LEGRABOX_pure_M_BLUMOTION_белый","frame":[160,109,10],"kind":"m","finish":"white","length":500,"slice":[10062,3378,3586,1716090,"0358dd338dc38d5f71873cc4f72a10930767ae60adfc348ea83c337e1e78469c"],"code":"m-white-500","parts":["bottom","rear"]},"b7ec515f6e7a69d9225729a38b54d1a8761b1648335ad81d27ba4f5e3dbff082":{"source":"LEGRABOX_pure_M, L=550_белый.fr3d","folder":"LEGRABOX_pure_M_BLUMOTION_белый","frame":[160,109,10],"kind":"m","finish":"white","length":550,"slice":[7491,3313,1898689,3825405,"648704ca13879c8a6adc78affd8a4f22f7c405f89e8050fb67ce814c3ba0f804"],"code":"m-white-550","parts":["bottom","rear"]},"b1183be4e49ecfa6a2dcef3139e673cbb15d3cae3d7e3699108cee8eb5c681a8":{"source":"LEGRABOX_pure_M, L=350_черный.fr3d","folder":"LEGRABOX_pure_M_BLUMOTION_Карбон черный","frame":[160,109,10],"kind":"m","finish":"black","length":350,"slice":[3170,3337,405044,2117328,"200dcf5e328b72eaac053f840fae4712add63754e597976caef972c5fbb4d86d"],"code":"m-black-350","parts":["rear","bottom"]},"12e79c70e52709e24127e9da7f16d9ab30cd6bcc95416beedd0c0fda03e3e5c6":{"source":"LEGRABOX_pure_M, L=400_черный.fr3d","folder":"LEGRABOX_pure_M_BLUMOTION_Карбон черный","frame":[160,109,10],"kind":"m","finish":"black","length":400,"slice":[3146,3346,405053,2117785,"86a722cfc20ecdc5f2a6941f8d6bd0429700a7a1814dfc0fdebe9b12fc87c79e"],"code":"m-black-400","parts":["rear","bottom"]},"2f8ec8ff5a5a6dbe72e5548c3b38a501313a9595691509aebb4f91abcf41ab13":{"source":"LEGRABOX_pure_M, L=450_черный.fr3d","folder":"LEGRABOX_pure_M_BLUMOTION_Карбон черный","frame":[160,109,10],"kind":"m","finish":"black","length":450,"slice":[2964,3346,405053,2115545,"0e05935b3b18af4809a828d5977286f74fa1f1bf64a4d2687dc3585d99817012"],"code":"m-black-450","parts":["rear","bottom"]},"978cb6b3f265f2d3636a4b3f2ec4d59a1c6b92c506d33fc3def4579125f786f1":{"source":"LEGRABOX_pure_M, L=500_черный (ПРОМ. УПАКОВКА).fr3d","folder":"LEGRABOX_pure_M_BLUMOTION_Карбон черный","frame":[160,109,10],"kind":"m","finish":"black","length":500,"slice":[2986,3346,405053,2117557,"d81d3a740dba769381e3914806be4885967e76aa46da0df5ec65f69deaa6e895"],"code":"m-black-500","parts":["rear","bottom"]},"94af28c4c23e5d042535dfc9b9aa816fbd7160b0fa36d2df2d73b7df966858d7":{"source":"LEGRABOX_pure_M, L=350_серый ОРИОН.fr3d","folder":"LEGRABOX_pure_M_BLUMOTION_серый ОРИОН","frame":[160,109,10],"kind":"m","finish":"grey","length":350,"slice":[8356,3313,1748411,3460587,"854f90afc12e0197bf224ae3ddf65a58979efe3f1ef66b57d6203bdcfde6c929"],"code":"m-grey-350","parts":["bottom","rear"]},"9851aa8ce66b06eb7bbd9534db1892e7d4cd348d7859916cc1f0b501942756f3":{"source":"LEGRABOX_pure_M, L=400_серый ОРИОН.fr3d","folder":"LEGRABOX_pure_M_BLUMOTION_серый ОРИОН","frame":[160,109,10],"kind":"m","finish":"grey","length":400,"slice":[8227,3313,1751099,3463723,"f702b5695c14b47a5a9d83deb8993ae06804414f566b78e368fa5138fe5f8a82"],"code":"m-grey-400","parts":["bottom","rear"]},"a1703f3a253347b7b41f81cf1f777473a3aaefc7b70edac7809ed691b75e5ccc":{"source":"LEGRABOX_pure_M, L=450_серый ОРИОН.fr3d","folder":"LEGRABOX_pure_M_BLUMOTION_серый ОРИОН","frame":[160,109,10],"kind":"m","finish":"grey","length":450,"slice":[7903,3313,1857163,3567547,"9965261c4edfaddbd24c3aa91b48ffb34fcc4955adc4e568e5c1eed5a6016a20"],"code":"m-grey-450","parts":["bottom","rear"]},"df91bcf6b9e27d8341784d787efd9ce3decf5151bd38b4ea8917f50b41f3eb0b":{"source":"LEGRABOX_pure_M, L=500_серый ОРИОН(ПРОМ. УПАКОВКА).fr3d","folder":"LEGRABOX_pure_M_BLUMOTION_серый ОРИОН","frame":[160,109,10],"kind":"m","finish":"grey","length":500,"slice":[7762,3313,3512,1715917,"cbed53e84d936fd76bd9fdc88f18341a3c50dd4fe5def0c872bdb8d8f7517be8"],"code":"m-grey-500","parts":["bottom","rear"]},"6880f151a442305b13040fba2257e3a0b4836420ab4bfb9104ed6d781b8fa5b8":{"source":"LEGRABOX_pure_M, L=550_серый ОРИОН.fr3d","folder":"LEGRABOX_pure_M_BLUMOTION_серый ОРИОН","frame":[160,109,10],"kind":"m","finish":"grey","length":550,"slice":[7456,3313,1898715,3825431,"3a1e1a66f2ab26f49f6e30ca4329e74caf3891d251bf97c44e09a8ab8921591b"],"code":"m-grey-550","parts":["bottom","rear"]},"d102b8a5b7c97425427bf65eeb13d8dcf29955c5d6ab1b9ced7b4047e28b8983":{"source":"Направляющая BLUMOTION_LEGRABOX, L=350,  40 кг..fr3d","folder":"Направляющая BLUMOTION_LEGRABOX","frame":[160,50,10],"kind":"rail","finish":"zn","length":350,"code":"rail-zn-350"},"ac760e2722388151665bc053ab381d2f1deda074dbb35f18451672c6f1c3d345":{"source":"Направляющая BLUMOTION_LEGRABOX, L=400,  40 кг..fr3d","folder":"Направляющая BLUMOTION_LEGRABOX","frame":[160,50,10],"kind":"rail","finish":"zn","length":400,"code":"rail-zn-400"},"68d85ad32e19fadcf575fde778c5a39ecf95b42d90523e5042235aee8c0a41bb":{"source":"Направляющая BLUMOTION_LEGRABOX, L=450,  40 кг..fr3d","folder":"Направляющая BLUMOTION_LEGRABOX","frame":[160,50,10],"kind":"rail","finish":"zn","length":450,"code":"rail-zn-450"},"e79575589e4a769c44e971292fe8663115551874bffc3cc376ebbf43516daf64":{"source":"Направляющая BLUMOTION_LEGRABOX, L=500,  40 кг..fr3d","folder":"Направляющая BLUMOTION_LEGRABOX","frame":[160,50,10],"kind":"rail","finish":"zn","length":500,"code":"rail-zn-500"},"b1097c8cd1649d5b3f603293ca58c8161b21a95b973963c93c8c462fae296b93":{"source":"Направляющая BLUMOTION_LEGRABOX, L=550,  40 кг..fr3d","folder":"Направляющая BLUMOTION_LEGRABOX","frame":[160,50,10],"kind":"rail","finish":"zn","length":550,"code":"rail-zn-550"}};
const DIRECT_RUNNERS={"55c7079ffbc34c66d55015769508fc8f9849e47e55dc7b66e1b0ead60a05ec54":{"sku":"117356","frame":[200,150,0]},"3b849cea131f05669af775e849cf31a0ebe0aa6d0cfb0ef009859bf7c316dcdd":{"sku":"12.0059","frame":[164,117,355]},"19f2091dd5d9c342d3c7ce05f5032abc1d90cbf85bd8a4aad3929ec0f6dd88e6":{"sku":"750.5501S","frame":[160.0,195.0,10.0],"blumFolder":"LEGRABOX_pure_C_BLUMOTION_серый ОРИОН","file":"LEGRABOX_pure_C, L=550_серый ОРИОН.fr3d"},"67e38305ff8a4e5bf59b3d6d09930e21b798dd51f05b3d4444e5ee9e9f57d9d8":{"sku":"750.5501S","frame":[160.0,191.0,10.0],"blumFolder":"LEGRABOX_pure_C внутр. ящик, релинг_BLUMOTION_серый ОРИОН","file":"LEGRABOX_pure_C внутр. ящик, релинг, L=550_серый ОРИОН.fr3d"},"ba4d1d6f6ea9c314a11efeb01d944a8ec1d06dc0a7ec5efa7bbc049fefa33897":{"sku":"12.0063","frame":[164.0,143.0,573.0],"aqInner":true},"fb634da40a868ee6a9e2626c9951a300eafc6704dbd28ca5cc396905c3a774cd":{"sku":"12.0062","frame":[164.0,143.0,523.0],"aqInner":true},"65e293075abc3f9aed1e92b4b7b2a9737cb0f7fe4b625fc4aa8834b340f0d7f0":{"sku":"12.0061","frame":[164.0,143.0,473.0],"aqInner":true},"5204796811f07e09b481787ec3a47659c20ab35edfcbe26e59395f0a66bb9bc4":{"sku":"12.0060","frame":[164.0,143.0,423.0],"aqInner":true},"3dc8ac02347440eb3213abe2584bc41b027f0d12642ab3ecbb7b01d7da562063":{"sku":"12.0059","frame":[164.0,143.0,373.0],"aqInner":true},"57d482fcfd9a9838f70d268541fa2aead5c950a13d168c36dc4bed30de90398f":{"sku":"12.0058","frame":[164.0,143.0,323.0],"aqInner":true},"8f3057a54a1e2f951fa34ac18a361ac8e994c1a0f2ecded27a3ba92aa883f456":{"sku":"12.0045","frame":[164.0,143.0,573.0],"aqInner":true},"af95c70d1363c5d98aecc68754a5c91d17de48b5ac8d337d043cdabaaecea1fb":{"sku":"12.0044","frame":[164.0,143.0,523.0],"aqInner":true},"5ccc6e1b183e5bfee65d405fdad628f25853fa66cefb43e68e842952eab2ce7b":{"sku":"12.0043","frame":[164.0,143.0,473.0],"aqInner":true},"5731987c8cfb4762fee4cb3ad8ca73786de8cb0edf19c3ebf776aa3513c4c280":{"sku":"12.0042","frame":[164.0,143.0,423.0],"aqInner":true},"f36a9aabd8ef9107384ff86486e14e5829caa7276c336aa5916d4dfad8ac497b":{"sku":"12.0041","frame":[164.0,143.0,373.0],"aqInner":true},"364afb68d283ed73419fe6639d6f5de0ca033cae9e3f1179727d5ed6b0775624":{"sku":"12.0040","frame":[164.0,143.0,323.0],"aqInner":true},"27d6720281e2ae0e43b840faad95a4a24abc07ac731ae1974eb105a3cd89fa7d":{"sku":"12.0069","frame":[164.0,232.0,573.0],"aqInner":true},"137f464237b1c707a09b5be55d1f423d5327e7df128a23e4708cf2c5b57f3e32":{"sku":"12.0068","frame":[164.0,232.0,523.0],"aqInner":true},"012cf7e4fa6ac3b57185291a12fe862cee9f9449c6339af733ddf782b7b8d402":{"sku":"12.0067","frame":[164.0,232.0,473.0],"aqInner":true},"12493be28a8cf3b3f7170044266661d5b07103218f6f3b02a7466fdfd1218366":{"sku":"12.0066","frame":[164.0,232.0,423.0],"aqInner":true},"0e4147a0b9ecb2609304ba32c943ff5f5bb47e775c0b4816778c0156833de27a":{"sku":"12.0065","frame":[164.0,232.0,373.0],"aqInner":true},"1290fcd94a62a8a7c62d725db283a7c52ae2b194cd9232f18c502d7e29c08663":{"sku":"12.0064","frame":[164.0,232.0,323.0],"aqInner":true},"878ce3b0c6a3c89b9a0fbf4f4ec2b299807d30e29257fc057086f1059aef9a90":{"sku":"12.0051","frame":[164.0,232.0,573.0],"aqInner":true},"5f3dfb222058ba1d19f0eb419357626a70a389263cf462c5188cc49d5f4bf2d4":{"sku":"12.0050","frame":[164.0,232.0,523.0],"aqInner":true},"a69354eb9c07c5ff74e97ba1861e32c7b038909e8cd5a1af98d7373fd34795df":{"sku":"12.0049","frame":[164.0,232.0,473.0],"aqInner":true},"1a1944cbc53e6c071e3e25a7a4ef4532f55962423b909d9cdf48215c418b3ab0":{"sku":"12.0048","frame":[164.0,232.0,423.0],"aqInner":true},"4005f7b8267a254e500ea61b9ff521fd5cc696a4d3e7389c9a4c2516d5eec299":{"sku":"12.0047","frame":[164.0,232.0,373.0],"aqInner":true},"8c4ccab581d425da7ab5e41d0e3aaf9b4b4ecdf49bb8fa8bcace31394b46edb5":{"sku":"12.0046","frame":[164.0,232.0,323.0],"aqInner":true}};
function fitOpening(obj,delta,article){
  if(!delta)return;
  const list=asList(obj),before=getLocalSize(list);
  if(!elasticTransformation.ObjectIsElasticBlock(list)||!Number.isFinite(before.x)||before.x+delta<=0)
    throw Error('Недоступна регулировка ширины фрагмента '+article+'.');
  const target={x:before.x+delta,y:before.y,z:before.z};
  elasticTransformation.ResizeObject(list,target);
  if(typeof obj.Build==='function')obj.Build();
  if(!(distance(getLocalSize(list),target)<=PLACEMENT_TOLERANCE_MM))
    throw Error('БАЗИС не подтвердил ширину фрагмента '+article+'.');
}
function verifyInnerLineBox(obj,item,rule,log){
  const [ref,h,d]=rule.frame,span=item.target.width;
  const panels=[];
  walkPanels(obj,p=>panels.push(p));
  const sizes={metalBottom:[span-75,d-33],metalRear:[span-87,h===143?68:183]};
  for(const [role,pair] of Object.entries(sizes)){
    const found=panels.filter(p=>panelMaterialKind(p.Name,p,item)===role);
    if(found.length!==1)throw Error('AQ LineBox · не найдены дно и задняя стенка ЛДСП 16 мм.');
    const panel=found[0],contour=panel.Contour;
    const {Min,Max}=contour;
    // H88 NL450, both finishes: the original rectangle stops 9 mm before
    // the front. Its local -Y points forward. Keep the rear edge fixed.
    if(role==='metalBottom'&&h===143&&d===473&&Math.abs(Max.y-Min.y-431)<.1){
      if(ref!==164||Math.abs(Max.x-Min.x-pair[0])>.1||!['12.0061','12.0043'].includes(rule.sku))
        throw Error('AQ LineBox · не подтверждён контур дна 450 мм.');
      const x=Min.x,y=Max.y-440,x1=Max.x,y1=Max.y;
      contour.Clear();
      for(const line of [[x,y,x1,y],[x1,y,x1,y1],[x1,y1,x,y1],[x,y1,x,y]])contour.AddLine(...line);
      panel.Build();
      log.push('AQ LineBox H88 · дно 431 → 440 мм до внутренней передней панели.');
    }
    const a=panel.Contour.Min,b=panel.Contour.Max;
    const sorted=[b.x-a.x,b.y-a.y].sort((x,y)=>x-y);
    if(!pair.sort((x,y)=>x-y).every((n,i)=>Math.abs(n-sorted[i])<.1))
      throw Error('AQ LineBox · БАЗИС не подтвердил размеры дна или задней стенки.');
  }
  log.push('AQ LineBox · скрытая шуфляда '+rule.sku+' · проём '+span+' мм · направляющие '+(d-23)+' мм.');
}
// The standard M donor includes its own pair of slides. On a shared front
// only the two outer slides belong, supplied by a separate full-span FR3D.
function sinkWingBuffer(source,rule){
  const zlib=require('zlib'),B=require('buffer').Buffer;
  const [offset,pos,start,end,expected]=rule.slice;
  const raw=zlib.inflateSync(source.subarray(offset));
  const result=B.concat([raw.subarray(0,start),raw.subarray(end)]);
  result.writeUInt32LE(raw.readUInt32LE(pos)-1,pos);
  if(crypto.createHash('sha256').update(result).digest('hex')!==expected)
    throw Error('Не подтверждён состав секции LEGRABOX M под мойку.');
  return B.concat([source.subarray(0,offset),zlib.deflateSync(result)]);
}
function sinkPartKeys(item){
  const rule=SINK_RUNNERS[item.source_sha256];
  if(!rule||rule.code!==item.sink_kit)throw Error('Проверьте артикул и исходник LEGRABOX под мойку.');
  const prefix=rule.kind!=='m'?'sink-':item.blank_item_id?.endsWith(':sink-left-bottom')?'sink-left-':'sink-right-';
  return (rule.parts||[]).map(k=>prefix+k);
}
function placeSinkRunner(obj,item,log){
  const keys=sinkPartKeys(item),rule=SINK_RUNNERS[item.source_sha256],t=item.target;
  const wing=rule.kind==='m',rail=rule.kind==='rail',span=t.width;
  if(!item.elastic_resize||!Number.isInteger(span)||span<(wing?160:564)||span>(wing?190:1164)||
    t.height!==rule.frame[1]||t.depth!==10||
    ['width','height','depth'].some((key,i)=>item.source_default?.[key]!==rule.frame[i])||
    keys.some(key=>!item.sink_parts?.[key]?.endsWith(':'+key)||!item.assembly_module?.sink_parts?.[key])||
    !rail&&!item.metal_drawer_materials)
    throw Error('Не подтверждены размеры или позиции деталей LEGRABOX под мойку.');
  obj.SetDefaultTransform();
  fitOpening(obj,span-rule.frame[0],item.sink_kit);
  const boards=[];
  walkPanels(obj,p=>{if(Number(p.Thickness)===16)boards.push(p);});
  if(boards.length!==keys.length)throw Error('Не совпало число деталей LEGRABOX под мойку.');
  boards.forEach((p,i)=>{
    const part=keys[i],bottom=part.endsWith('-base')||part.endsWith('-bottom');
    const dims=bottom?[wing||rule.kind==='strip'?span-35:112,rule.length-10]:
      part==='sink-bridge'?[span-247,63]:wing?[span-38,63]:[rule.kind==='strip'?108:109,148];
    const {Min,Max}=p.Contour;
    const sizes=[Max.x-Min.x,Max.y-Min.y].sort((a,b)=>a-b);
    if(panelMaterialKind(p.Name,p,item)!==(bottom?'metalBottom':'metalRear')||
       !dims.sort((a,b)=>a-b).every((n,j)=>Math.abs(n-sizes[j])<.1))
      throw Error('БАЗИС не подтвердил деталь '+part+' под мойку.');
  });
  const materialChecks=rail?[]:applyProjectMaterials(obj,item,log);
  placeByFrame(obj,null,item,log,{x:span/2,y:0,z:5});
  log.push('LEGRABOX под мойку · '+item.sink_kit+' · проём '+span+' мм · деталей ЛДСП '+keys.length+'.');
  return {materialChecks,profileChecks:[]};
}

function placeDirectRunner(obj,item,log){
  const rule=DIRECT_RUNNERS[item.source_sha256],target=item.target;
  if(!rule||rule.sku!==item.runner_article||!item.elastic_resize||
     !Number.isFinite(target.width)||target.width<rule.frame[0]||target.width>2400||
     target.height!==rule.frame[1]||target.depth!==rule.frame[2]||
     ['width','height','depth'].some((key,i)=>item.source_default[key]!==rule.frame[i]))
    throw Error('Не подтверждены размер и исходник направляющих.');
  obj.SetDefaultTransform();
  fitOpening(obj,target.width-rule.frame[0],rule.sku);
  if(rule.aqInner)verifyInnerLineBox(obj,item,rule,log);
  if(rule.blumFolder){
    const panels=[];
    walkPanels(obj,panel=>panels.push(panel));
    const sizes={metalBottom:[target.width-35,540],metalRear:[target.width-38,148]};
    for(const kind of Object.keys(sizes)){
      const matches=panels.filter(p=>panelMaterialKind(p.Name,p,item)===kind);
      if(matches.length!==1)throw Error('LEGRABOX C 550 · не найдены дно и задняя стенка ЛДСП 16 мм.');
      const {Min,Max}=matches[0].Contour;
      const actual=[Max.x-Min.x,Max.y-Min.y].sort((a,b)=>a-b);
      if(!sizes[kind].sort((a,b)=>a-b).every((n,i)=>Math.abs(n-actual[i])<.1))
        throw Error('LEGRABOX C 550 · БАЗИС не подтвердил размеры дна или задней стенки.');
    }
    log.push('LEGRABOX C 550 · '+(rule.frame[1]===191?'внутренняя с релингом':'наружная')+
      ' · проём '+target.width+' мм · дно '+(target.width-35)+' × 540 · задняя стенка '+(target.width-38)+' × 148 мм.');
  }
  const materialChecks=applyProjectMaterials(obj,item,log);
  applyDonorEdging(obj,item,log);
  placeByFrame(obj,null,item,log,{x:target.width/2,y:0,z:target.depth/2});
  return {materialChecks,profileChecks:[]};
}

const MAGIC_CORNER_SOURCES={
  "magic-114073-left": {
    "article": "114073",
    "sha": "d2856d5aec2ba2ea8f06500f06f36bc2b029261db9e55e6a170696022e106963",
    "anchor": [
      0,
      0.096,
      0
    ],
    "side": "left",
    "compressedOffset": 2239,
    "holeList": 27879,
    "payloadSHA": "2a653f05a65e3fdf0f12cd779d6007af7656a3749eace48a90185e69f40b2cb4"
  },
  "magic-114073-right": {
    "article": "114073",
    "sha": "aada206fc26e8022909c223d84bbb62eb25473a249644bf5731c4c4c3f64145e",
    "anchor": [
      0,
      0.096,
      0
    ],
    "side": "right",
    "compressedOffset": 2207,
    "holeList": 92819,
    "payloadSHA": "41cf262783979c907565bd163c4e3b1fcae6817dcd46c18ab53de61a35d0d694"
  },
  "magic-112515-left": {
    "article": "112515",
    "sha": "ac9287d99785a6a0efe678513984d5a7a7700b515259e3f1dcdcf87c7954d780",
    "anchor": [
      0,
      0.096,
      0
    ],
    "side": "left",
    "compressedOffset": 2269,
    "titleAt": 130956,
    "payloadSHA": "740c54f174bf9f602e0d0e0a02e98efdf5d51ccb6afaedf3ec7a5117a36c70c3"
  },
  "magic-112515-right": {
    "article": "112515",
    "sha": "23b39856c5cbc8d1be7c307e9e54418b526fc92cc0e350cf52d5eb412ddfd5cf",
    "anchor": [
      0,
      0.096,
      0
    ],
    "side": "right",
    "compressedOffset": 2208,
    "titleAt": 130993,
    "payloadSHA": "ff84e4bb5b6a163148bb8440490cb3cda6c4e6dbf2148e10c1f7c0543943f36b"
  }
};
Object.assign(WARDROBE_FITTING_SOURCES,MAGIC_CORNER_SOURCES);

function placeWardrobeFitting(obj,item,log,host){
  const pin=MAGIC_CORNER_SOURCES[item.wardrobe_fitting],fit=item.magic_corner;
  if(pin||fit||item.fitting_id==='magic-corner'){
    if(!pin||!fit||item.fitting_id!=='magic-corner'||fit.side!==pin.side||
       ![fit.clear,fit.opening,fit.depth,fit.height].every(Number.isFinite)||
       !(pin.article==='112515'&&pin.side==='left'?[452,453]:[450]).includes(fit.required)||
       fit.clear<(pin.article==='112515'?755:750)||fit.opening<fit.required||fit.depth<530||fit.height<650)
      throw Error('Проверьте корпус и сторону установки магического угла.');
    log.push('Магический угол '+pin.article+' · '+(pin.side==='left'?'слева':'справа')+' · дно, 4 отверстия Ø3 × 3 мм.');
  }
  if(item.wardrobe_fitting.startsWith('tall-cargo-')||item.cargo_opening_mm!=null)return placeTallCargo(obj,item,log);
  const rule=WARDROBE_FITTING_SOURCES[item.wardrobe_fitting];
  if(!rule||rule.sha!==item.source_sha256||rule.article!==item.article||![0,90,180,270].includes(item.rotation))
    throw Error('Не подтверждены модель и исходник наполнения AKS.');
  const width=item.span_mm,delta=rule.span?width-rule.ref:0,zero={x:0,y:0,z:0};
  if(rule.span&&(!Number.isFinite(width)||width<rule.span[0]||width>rule.span[1]))throw Error('Ширина вне диапазона механизма AKS.');
  const kitchen=item.kitchen_opening_mm!=null;
  if((kitchen&&rule.clearWidth!==item.kitchen_opening_mm)||(!kitchen&&rule.clearWidth&&!rule.legacy))
    throw Error('Проверьте ширину проёма для '+item.article+'.');
  obj.SetDefaultTransform();
  const parts=[],frames=[],usedFix=new Set(),remaining=(rule.parts||[]).slice();
  const vectorOf=([x,y,z])=>({x,y,z});
  function inspect(parent){
    const list=asList(parent);
    for(let i=0;i<Number(list?.Count||0);i++){
      const child=childAt(list,i);if(!child)throw Error('Не прочитана деталь механизма AKS.');
      const original=String(child.Name||''),name=original.split('\r')[0],at=profilePoint(obj,child,zero);
      if(rule.fix){
        const material=objectTypeChecker.ObjectIsExtrusionBody(child)?nativeMaterialName(child):'';
        for(const [before,after] of Object.entries(rule.fix)){
          if(original===before){historyOperations.RegisterObjectChanging(child);child.Name=after;if(String(child.Name)!==after)throw Error('БАЗИС не подтвердил артикул механизма.');usedFix.add(before);}
          if(material===before){historyOperations.RegisterObjectChanging(child);child.MaterialName=after;if(nativeMaterialName(child)!==after)throw Error('БАЗИС не подтвердил артикул профиля.');usedFix.add(before);}
        }
      }
      if(rule.span&&isServiceFrame(child)&&Math.abs(child.Width-rule.ref)<.05)frames.push(child);
      const index=remaining.findIndex(p=>p.n===name&&distance(at,vectorOf(p.p))<.08);
      if(index>=0){const [p]=remaining.splice(index,1);parts.push({child,p,at});}
      inspect(child);
    }
  }
  inspect(obj);
  if(remaining.length||usedFix.size!==Object.keys(rule.fix||{}).length)
    throw Error('Не совпал состав исходного фрагмента '+item.article+'.');
  for(const frame of frames)if(delta){historyOperations.RegisterObjectChanging(frame);frame.Width=width;}
  const desiredPoint=(at,p)=>({x:at.x+(p.move?.[0]??p.f*delta),y:at.y+(p.move?.[1]??0),z:at.z+(p.move?.[2]??0)});
  for(const {child,p,at} of parts){
    if(p.length!=null){
      if(Math.abs(child.Thickness-p.length)>.05)throw Error('Исходная длина профиля не совпала.');
      if(delta){historyOperations.RegisterObjectChanging(child);child.Thickness=p.length+p.sign*delta;if(typeof child.Build==='function')child.Build();}
    }
    if(delta||p.move){
      const target=obj.ToGlobal(desiredPoint(at,p)),current=child.ToGlobal(zero);
      const shift={x:target.x-current.x,y:target.y-current.y,z:target.z-current.z};
      if(Math.hypot(shift.x,shift.y,shift.z)>.001){historyOperations.RegisterObjectChanging(child);child.TranslateGCS(shift);}
    }
  }
  if((delta||parts.some(({p})=>p.move))&&typeof obj.Build==='function')obj.Build();
  for(const {child,p,at} of parts){
    const desired=desiredPoint(at,p);
    if(distance(profilePoint(obj,child,zero),desired)>.08||p.length!=null&&Math.abs(child.Thickness-p.length-p.sign*delta)>.05)
      throw Error('БАЗИС не подтвердил установку механизма '+item.article+'.');
  }
  if(kitchen&&rule.opening)fitOpening(obj,rule.opening-rule.ref,item.article);
  if(kitchen&&item.article==='36027')log.push('NORWIG 36027 · выставьте задние стабилизаторы в проём 114 мм по шагу 7 инструкции AKS.');
  if(rule.hanger)fitCabinetHanger(obj,item,rule,log);
  const railChecks=rule.hanger?addHangerRails(obj,item,host,log):[];
  if(rule.dryer)fitWallDryer(obj,item,rule);
  placeByFrame(obj,null,item,log,vectorOf(rule.anchor));
  return {materialChecks:[],profileChecks:[],railChecks};
}

function placeWardrobeRod(obj,item,log){
  const model=ROD_SOURCES[item.source_sha256],span=item.span_mm;
  if(!model||!item.wardrobe_rod||model.article!==item.article||!Number.isInteger(span)||span<100||span>2400||
      item.cut_mm!==span-model.cutAllowance||item.holders_included!==2||![0,90,180,270].includes(item.rotation)){
    throw Error('Проверьте исходник, чистую ширину и комплектность штанги.');
  }
  obj.SetDefaultTransform();
  const frames=[],fixings=[],profiles=[],zero={x:0,y:0,z:0};
  function inspect(parent){
    const list=asList(parent);
    for(let i=0;i<Number(list?.Count||0);i++){
      const child=childAt(list,i);
      if(!child)throw Error('Не прочитана деталь штанги.');
      const name=String(child.Name||'').split('\r')[0].trim();
      if(isServiceFrame(child))frames.push(child);
      else if(name==='Штанга гардеробная'&&objectTypeChecker.ObjectIsExtrusionBody(child))profiles.push(child);
      else if(name==='Держатель штанги'||/^Саморез универсальный/i.test(name)){
        const at=profilePoint(obj,child,zero),right=Math.abs(at.x-300)<.05;
        if(!right&&Math.abs(at.x)>.05)throw Error('Крепление не совпало с торцом исходной штанги.');
        fixings.push({child,right,at,holder:name==='Держатель штанги'});
      }else inspect(child);
    }
  }
  inspect(obj);
  const tube=profiles[0],close=(a,b)=>Math.abs(a-b)<.05;
  if(frames.length!==2||frames.some(f=>!close(f.Width,300))||profiles.length!==1||
      !close(tube.Thickness,-(300-model.cutAllowance))||
      [false,true].some(right=>fixings.filter(p=>p.right===right&&p.holder).length!==1||
        fixings.filter(p=>p.right===right&&!p.holder).length!==model.screws)){
    throw Error('Не подтверждены геометрия трубы и крепления на обоих торцах FR3D.');
  }
  const delta=span-300;
  if(delta){
    for(const f of frames){historyOperations.RegisterObjectChanging(f);f.Width=span;if(typeof f.Build==='function')f.Build();}
    historyOperations.RegisterObjectChanging(tube);tube.Thickness=-item.cut_mm;if(typeof tube.Build==='function')tube.Build();
    const a=obj.ToGlobal(zero),b=obj.ToGlobal({x:delta,y:0,z:0});
    for(const p of fixings)if(p.right){
      historyOperations.RegisterObjectChanging(p.child);
      p.child.TranslateGCS({x:b.x-a.x,y:b.y-a.y,z:b.z-a.z});
    }
    if(typeof obj.Build==='function')obj.Build();
  }
  if(!close(tube.Thickness,-item.cut_mm)||frames.some(f=>!close(f.Width,span))||fixings.some(p=>{
    const target={x:p.right?span:0,y:p.at.y,z:p.at.z};
    return distance(profilePoint(obj,p.child,zero),target)>.05;
  }))throw Error('БАЗИС не подтвердил длину штанги или положение родных держателей.');
  placeByFrame(obj,null,item,log,{x:0,y:model.axisY,z:model.axisZ});
  return {materialChecks:[],profileChecks:[]};
}

// These identities are the four workshop assemblies, including their native
// elastic parameters, carrier panels, joint scheme, and fitting drillings.
const WARDROBE_TRIM_SOURCES={
 '30be270bbfac56f50a29e10319db4d64a03afe46e58abca0b46d265458078dd1':'left',
 '6021bf08e71f565041b181a01e3b8db350e1d1fa767f5fc26665aef391918604':'right',
 '2fb535965b6a2cdd48a5061256dc72f45ea8e09c73645833049150ee0b293eec':'end',
 '1593b2bf163f12120e40c96b9feca7ff7a035da5ba5b67f96f197b97aaf7f5a9':'cap'
};
// Elastic planes in the four pinned FR3Ds, in millimetres from the frame minimum.
const SIDE_TRIM_PLANES = {x:55,y:845};
const TRIM_PLANES = {left:SIDE_TRIM_PLANES,right:SIDE_TRIM_PLANES,end:{y:795,z:55},cap:{x:845,y:65}};

// The original euro contour samples each 45° R15 arc in 12 equal chords.
// Recover native arcs instead of exporting a polygonal milling path.
// BAZIS 2025 truncates fractional ResizeObject targets. Restore only the free
// straight ends of these pinned panels. The R15 seam, its slots and bores stay fixed.
const CORNER_TOP_SHAPES=Object.freeze({
 '6279be30a2574a1b0429c042ab408e8609435f841fbd4047a84650b3bef1c169':'left',
 'e0ea79d849b4ba6617c4f9161466c0e269f4385a14140bdb324c4bb172340162':'u',
 '17a5423772db88d525ea55cfec1922397627405e42a8248bc48137d497ce01c3':'right',
 'c9d3f86f0dec92ead60a9441b69fb7cc0bc177b35a2617b8d1626589a0e42d5b':'left',
 'fc0ce87b5f631c3c6ef74e53dbb3ecf2f69c1fe42a8a3e4fbca7a8d6a984aed4':'u',
 '496fe05d34eec1de29eb30c8fbb81a57e9dcbd9fdcf2654a33a5bf79cb7f19b0':'right'
});
function fitFractionalTop(root,item,target,after,log){
 const shape=CORNER_TOP_SHAPES[item.source_sha256];
 if(!shape||target.y!==38||Math.abs(after.size.y-38)>PLACEMENT_TOLERANCE_MM)return after;
 const axes=['x','z'].filter(k=>Math.abs(target[k]-after.size[k])>PLACEMENT_TOLERANCE_MM);
 if(!axes.length||axes.some(k=>Number.isInteger(target[k])||Math.abs(target[k]-after.size[k])>=1||
    (k==='x'&&shape!=='left')||target[k]<=600))return after;
 const list=asList(root),frames=[],panels=[],ends=[];
 for(let i=0;i<list.Count;i++){
  const child=childAt(list,i);if(isServiceFrame(child))frames.push(child);
 }
 walkPanels(root,p=>panels.push(p));
 if(frames.length!==1||panels.length!==(shape==='u'?3:2))throw Error('Проверьте состав угловой столешницы.');
 const checkPoint=(panel,p)=>profilePoint(root,panel,{x:p.x,y:p.y,z:0});
 for(const panel of panels){
  const count=Number(panel.Contour.Count);
  const corners=[];
  for(let i=0;i<count;i++){
   const line=childAt(panel.Contour,i);
   for(const key of ['Pos1','Pos2']){
    const point=checkPoint(panel,line[key]);
    corners.push({i,key,point});
   }
  }
  ends.push({panel,count,corners,cuts:Number(panel.Cuts.Count),edges:Number(panel.Butts.Count)});
 }
 for(const axis of axes){
  const bound=after.min[axis]+after.size[axis],goal=after.min[axis]+target[axis];
  // Each straight free end has two corners, each shared by two contour elements.
  const expected=axis==='z'&&shape==='u'?2:1;
  let changed=0;
  for(const plan of ends){
   const far=plan.corners.filter(p=>Math.abs(p.point[axis]-bound)<.001);
   if(!far.length)continue;
   if(far.length!==4||new Set(far.map(p=>p.i)).size!==3)
    throw Error('Не удалось определить свободный торец столешницы.');
   for(const vertex of far){vertex.point[axis]=goal;vertex.move=true;}
   changed++;
  }
  if(changed!==expected)throw Error('Проверьте свободные торцы столешницы.');
 }
 for(const {panel,corners} of ends){
  if(!corners.some(v=>v.move))continue;
  historyOperations.RegisterObjectChanging(panel);
  for(const {i,key,point,move} of corners)if(move){
   const local=vector(panel.ToObject(root.ToGlobal(point)),'worktop.point');
   childAt(panel.Contour,i)[key]={x:local.x,y:local.y};
  }
  panel.Build();
 }
 const frame=frames[0];
 historyOperations.RegisterObjectChanging(frame);
 if(axes.includes('x'))frame.Width=target.x;
 if(axes.includes('z'))frame.Depth=target.z;
 if(typeof frame.Build==='function')frame.Build();
 if(typeof root.Build==='function')root.Build();
 for(const {panel,corners,count,cuts,edges} of ends){
  if(Number(panel.Contour.Count)!==count||Number(panel.Cuts.Count)!==cuts||Number(panel.Butts.Count)!==edges||
     corners.some(p=>distance(checkPoint(panel,childAt(panel.Contour,p.i)[p.key]),p.point)>PLACEMENT_TOLERANCE_MM))
   throw Error('Не подтверждены контур, пазы или кромка угловой столешницы.');
 }
 const fitted=readFrame(list);
 if(distance(fitted.min,after.min)>PLACEMENT_TOLERANCE_MM||distance(fitted.size,target)>PLACEMENT_TOLERANCE_MM)
  throw Error('Не подтверждены точные габариты угловой столешницы.');
 log.push('Угловая столешница · проверены свободные торцы и габарит '+fmtSize(fitted.size)+' мм.');
 return fitted;
}

function euroWorktopPath(outline,target,orientation){
 const bad=()=>{throw Error('Проверьте контур еврозапила и габарит столешницы.');};
 if(!Array.isArray(outline)||![17,18,32].includes(outline.length)||
  outline.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))bad();
 for(const [axis,limit] of [[0,target.width],[1,target.depth]]){
  const values=outline.map(p=>p[axis]);
  if(Math.abs(Math.min(...values))>.001||Math.abs(Math.max(...values)-limit)>.001)bad();
 }
 const path=[],points=outline.slice(),length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const area=points.reduce((s,p,i)=>{const q=points[(i+1)%points.length];return s+p[0]*q[1]-p[1]*q[0];},0);
 if(!area||!orientation)bad();
 if(area*orientation<0)points.reverse();
 const chord=30*Math.sin(Math.PI/96);
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length];
  if(i+12<points.length&&Math.abs(length(a,b)-chord)<.0001){
   const end=points[i+12];
   for(let j=1;j<=12;j++){
    if(Math.abs(length(a,points[i+j])-30*Math.sin(j*Math.PI/96))>.0001||
       Math.abs(length(points[i+j-1],points[i+j])-chord)>.0001)bad();
   }
   path.push([a,points[i+6],end]);i+=11;
  }else{
   if(length(a,b)<.001)bad();
   path.push([a,b]);
  }
 }
 if(path.filter(p=>p.length===3).length!==(outline.length===32?2:1))bad();
 return path;
}
function addEuroGrooves(root,panel,frame,item){
 const grooves=[];
 const local=(x,z)=>vector(panel.ToObject(root.ToGlobal({x:x+frame.min.x,y:frame.min.y,z:z+frame.min.z})),'euro.underside');
 const bores=item.euro_bores||[];
 if(bores.length&&![2,4].includes(bores.length))throw Error('Проверьте число стяжек еврозапила.');
 for(const {x,z,end_x,end_z} of bores){
  if(![x,z,end_x,end_z].every(Number.isFinite)||Math.abs(Math.hypot(x-end_x,z-end_z)-50)>.01||
     Math.min(x,z,item.target.width-x,item.target.depth-z)<17.5||
     Math.min(end_x,end_z,item.target.width-end_x,item.target.depth-end_z)<-.01)
   throw Error('Присадка стяжки AKS 100 мм выходит за границы столешницы.');
  const a=local(end_x,end_z),b=local(x,z);
  if(Math.min(Math.abs(a.z),Math.abs(a.z-38))>.05||Math.abs(a.z-b.z)>.05)
   throw Error('Не найдена нижняя пласть столешницы для стяжки AKS.');
  const low=a.z<19?0:18,high=low+20;
  const plan={name:'Паз для еврозапила',line:[a.x,a.y,b.x,b.y],profile:[[-4,low],[4,low],[4,high],[-4,high]]};
  const index=Number(panel.Cuts.Count);
  const cut=panelOperations.AddCut(panel,panelOperations.cutType.freeForm,plan.name);
  cut.Trajectory.AddLine(...plan.line);
  for(let i=0;i<4;i++)cut.Contour.AddLine(...plan.profile[i],...plan.profile[(i+1)%4]);
  grooves.push({panel,index,plan});
 }
 return grooves;
}
function fitEuroWorktop(root,panel,points,frame,item){
 const winding=points.reduce((s,a,i)=>i%2?s:s+a.x*points[i+1].z-a.z*points[i+1].x,0);
 const path=euroWorktopPath(item.euro_worktop,item.target,winding);
 const at=([x,z])=>({x:x+frame.min.x,y:points[0].y,z:z+frame.min.z});
 const local=p=>vector(panel.ToObject(root.ToGlobal(at(p))),'euro.point');
 historyOperations.RegisterObjectChanging(panel);
 panel.Contour.Clear();
 for(const segment of path){
  const [a,b,c]=segment.map(local);
  if(c)panel.Contour.AddArc3(a,b,c);
  else panel.Contour.AddLine(a.x,a.y,b.x,b.y);
 }
 const grooves=addEuroGrooves(root,panel,frame,item);
 panel.Build();
 return ()=>{
  for(const groove of grooves)verifyPanelMachining(groove);
  const contour=panel.Contour;
  if(contour.Count!==path.length)throw Error('Изменилось число торцов еврозапила.');
  for(let i=0;i<path.length;i++){
   const line=childAt(contour,i),s=path[i];
   for(const [p,expected] of [[line.Pos1,s[0]],[line.Pos2,s[s.length-1]]]){
    if(distance(profilePoint(root,panel,{x:p.x,y:p.y,z:0}),at(expected))>PLACEMENT_TOLERANCE_MM)
     throw Error('Не совпадает контур еврозапила на детали «'+item.name+'».');
   }
  }
 };
}
// The straight workshop donor has only a length elasticity plane. Resize its original
// four-edge panel and frame together for cut-down standard worktop runs.
function fitStraightWorktop(root,item,log){
 const target=item.target;
 if(item.source_sha256!=='fea514f1f7c608a2e81ddaf4d5c473451ec0f341b463c4479fb40d7f7b0b3c8f'||
    !target||!Number.isFinite(target.width)||target.width<=0||target.width>4100||
    !Number.isFinite(target.depth)||target.depth<200||target.depth>1200||target.height!==38)
  throw Error('Проверьте исходную прямую столешницу и размеры детали.');
 root.SetDefaultTransform();
 const list=asList(root),before=readFrame(list),parts=[];
 walkPanels(root,p=>parts.push(p));
 if(parts.length!==1||distance(before.size,{x:1800,y:38,z:600})>PLACEMENT_TOLERANCE_MM)throw Error('Не найдена исходная панель столешницы 1800 × 600 × 38 мм.');
 const panel=parts[0],points=trimOutline(root,panel);
 for(let i=0;i<list.Count;i++){
  const child=childAt(list,i);if(!isServiceFrame(child))continue;
  historyOperations.RegisterObjectChanging(child);child.Width=target.width;child.Depth=target.depth;
  if(typeof child.Build==='function')child.Build();
 }
 const expected={min:before.min,size:{x:target.width,y:38,z:target.depth}};
 const check={panel,name:item.name,points:targetTrimOutline(points,{x:900,z:300},before,expected)};
 const verify=item.euro_worktop?fitEuroWorktop(root,panel,points,before,item):null;
 if(!verify)fitTrimOutline(root,check,log);
 if(typeof root.Build==='function')root.Build();
 if(verify){verify();log.push('Еврозапил R15 · '+item.name+' · '+target.width+' × '+target.depth+' мм.');}
 else verifyTrimOutline(root,check);
 const after=readFrame(list);
 if(distance(after.size,expected.size)>PLACEMENT_TOLERANCE_MM)throw Error('Габарит столешницы не перестроился.');
 const materialChecks=applyProjectMaterials(root,item,log);
 placeByFrame(root,after,item,log);
 return {frame:after,placementFrame:after,materialChecks,profileChecks:[]};
}

function trimOutline(root,panel){
 const contour=panel.Contour,points=[];
 if(!contour||contour.Count!==4)throw Error('Ожидался прямоугольный контур детали «'+panel.Name+'».');
 for(let i=0;i<contour.Count;i++){
  const line=childAt(contour,i);
  if(!line||!line.Pos1||!line.Pos2)throw Error('Не прочитан торец детали «'+panel.Name+'».');
  for(const p of [line.Pos1,line.Pos2])points.push(profilePoint(root,panel,{x:p.x,y:p.y,z:0}));
 }
 return points;
}

function panelEdgeLocations(root,panel,rotation=0,tolerance=.1){
 const contour=panel.Contour,segments=[];
 for(let i=0;i<Number(contour?.Count||0);i++){
  const line=childAt(contour,i);
  if(!line?.Pos1||!line.Pos2)continue;
  const point=p=>rotateScene(profilePoint(root,panel,{x:p.x,y:p.y,z:0}),-rotation);
  segments.push({elem:i,a:point(line.Pos1),b:point(line.Pos2)});
 }
 if(!segments.length)return null;
 const points=segments.flatMap(({a,b})=>[a,b]);
 const limits=Object.fromEntries(['x','y','z'].map(axis=>{
  const values=points.map(p=>p[axis]);return [axis,[Math.min(...values),Math.max(...values)]];
 }));
 const size=Object.fromEntries(Object.entries(limits).map(([axis,[lo,hi]])=>[axis,hi-lo]));
 const axis=['x','y','z'].find(dir=>size[dir]<.1);
 if(!axis)return null;
 const plane=['x','y','z'].filter(dir=>dir!==axis);
 for(const segment of segments){
  segment.sides=plane.flatMap(dir=>limits[dir].flatMap((bound,i)=>
   Math.abs(segment.a[dir]-bound)<tolerance&&Math.abs(segment.b[dir]-bound)<tolerance?[dir+(i?'+':'-')]:[]));
 }
 return {axis,plane,size,segments};
}

function donorEdgePlan(panel,geometry,parts,mode,item){
 const {axis,plane,size}=geometry;
 const name=normalizePanelName(panel.Name);
 const possible=parts.filter(p=>p.edge_plan&&p.orientation?.thickness_axis===axis&&Math.abs(p.thickness-Number(panel.Thickness))<.1);
 const named=possible.filter(p=>normalizePanelName(p.name)===name);
 const bySize=pool=>pool.filter(p=>plane.every(dir=>Math.abs(p.size[dir]-size[dir])<3));
 const close=bySize(named.length?named:possible);
 const matched=close.length?close:named;
 const plans=new Map(matched.map(p=>[JSON.stringify(p.edge_plan),p.edge_plan]));
 if(plans.size===1)return plans.values().next().value;
 const kind=panelMaterialKind(panel.Name,panel,item);
 const all=plane.flatMap(dir=>[dir+'-',dir+'+']);
 const front=kind==='front' || /(^| )фасад/.test(name);
 const shelf=/(^| )полка/.test(name);
 if(mode==='premium'||front||mode==='standard'&&shelf)return {sides:all,replace:true,thickness:front?2:1};
 if(mode!=='economy'||!kind)return null;
 const hidden=kind==='hdf'||/царга задн|заднее ребро/.test(name);
 const drawer=/шуф|ящик|боковая напр/.test(name);
 const sides=hidden?[]:[drawer&&axis!=='y'||axis==='z'?'y+':'z+'];
 return {sides,replace:true,thickness:1};
}

function applyDonorEdging(obj,item,log){
 const mode=item.edging?.mode,parts=item.construction?.parts;
 if(!mode||!Array.isArray(parts))return;
 let count=0;
 walkPanels(obj,panel=>{
  if(Number(panel.Thickness)<10||protectedOpticalKind(panel.Name,panel,item)||!panel.Butts)return;
  const geometry=panelEdgeLocations(obj,panel);
  if(!geometry)return;
  const plan=donorEdgePlan(panel,geometry,parts,mode,item);
  if(!plan)return;
  const {sides,replace,thickness}=plan,butts=panel.Butts;
  const entire=geometry.plane.every(axis=>sides.includes(axis+'-')&&sides.includes(axis+'+'));
  const wanted=new Set(geometry.segments.filter(line=>entire||line.sides.some(side=>sides.includes(side))).map(line=>line.elem));
  const old=new Map(Array.from({length:butts.Count},(_,i)=>{const b=butts.Butts[i];
   return [Number(b.ElemIndex),{material:b.Material,sign:b.Sign,thickness:b.Thickness,width:b.Width,
    clip:b.ClipPanel,allowance:b.Allowance,overhung:b.Overhung,cut:b.CutIndex}];}));
  if(!replace)for(const elem of old.keys())wanted.add(elem);
  if(wanted.size===old.size&&[...wanted].every(elem=>old.has(elem)))return;
  historyOperations.RegisterObjectChanging(panel,false);
  butts.Clear();
  for(const elem of [...wanted].sort((a,b)=>a-b)){
   const original=old.get(elem),edge=butts.Add(),facade=thickness===2;
   edge.ElemIndex=elem;edge.Material=original?.material??(facade?'ПВХ В цвет фасада\rВ цвет фасада':'ПВХ В цвет корпуса\rЦвет корпуса');
   edge.Sign=original?.sign??(facade?'В цвет фасада':'В цвет корпуса');
   edge.Thickness=original?.thickness??thickness;edge.Width=original?.width??Math.max(22,Number(panel.Thickness)+2);
   edge.ClipPanel=true;edge.Allowance=edge.Thickness;
   edge.Overhung=original?.overhung??0;edge.CutIndex=original?.cut??-1;
  }
  if(typeof panel.Build==='function')panel.Build();
  const role=panelMaterialKind(panel.Name,panel,item);
  if(role)assignCatalogueEdges(panel,materialPalette(item)[role],log);
  if(butts.Count!==wanted.size||Array.from({length:butts.Count},(_,i)=>Number(butts.Butts[i].ElemIndex)).some(elem=>!wanted.has(elem)))
   throw Error('БАЗИС не сохранил кромку панели «'+panel.Name+'».');
  count++;
 });
 if(count)log.push('КРОМЛЕНИЕ FR3D: изменено '+count+' панелей.');
}

function targetTrimOutline(points,planes,from,to){
 return points.map(point=>{
  const target={};
  for(const axis of ['x','y','z']){
   const value=point[axis]-from.min[axis];
   const displacement=axis in planes && value>planes[axis] ? to.size[axis]-from.size[axis] : 0;
   target[axis]=to.min[axis]+value+displacement;
  }
  return target;
 });
}

function verifyTrimOutline(root,check){
 const actual=trimOutline(root,check.panel);
 const index=actual.findIndex((p,i)=>distance(p,check.points[i])>PLACEMENT_TOLERANCE_MM);
 if(index>=0)throw Error('Контур детали «'+check.name+'», торец '+(1+Math.floor(index/2))+
  '. Требуется XYZ '+fmtSize(check.points[index])+' мм, получено '+fmtSize(actual[index])+' мм.');
}

// ResizeObject also updates the native joint scheme. Some BAZIS instances
// update the frame before all four panel edges follow. Keep the panel, its
// orientation and the original edge numbering when correcting the contour.
function fitTrimOutline(root,check,log){
 const panel=check.panel,actual=trimOutline(root,panel);
 if(actual.every((p,i)=>distance(p,check.points[i])<=PLACEMENT_TOLERANCE_MM))return;
 const local=check.points.map(p=>vector(panel.ToObject(root.ToGlobal(p)),'trim.point'));
 const dz=local[0].z;
 if(local.some(p=>Math.abs(p.z-dz)>PLACEMENT_TOLERANCE_MM))
  throw Error('Изменилась ориентация панели «'+check.name+'».');
 historyOperations.RegisterObjectChanging(panel);
 if(Math.abs(dz)>PLACEMENT_TOLERANCE_MM){
  const a=panel.ToGlobal({x:0,y:0,z:0}),b=panel.ToGlobal({x:0,y:0,z:dz});
  panel.TranslateGCS({x:b.x-a.x,y:b.y-a.y,z:b.z-a.z});
 }
 panel.Contour.Clear();
 for(let i=0;i<local.length;i+=2){
  const a=local[i],b=local[i+1];
  panel.Contour.AddLine(a.x,a.y,b.x,b.y);
 }
 panel.Build();
 verifyTrimOutline(root,check);
 log.push('Восстановлен контур детали «'+check.name+'» по плоскостям родного FR3D.');
}

function trimFittings(check){
 const list=asList(check.root);
 let cams=0,dowels=0;
 for(let i=0;i<list.Count;i++){
  const obj=childAt(list,i);
  if(!/^ст[. ]+эксцентриковая/i.test(String(obj?.Name||'')))continue;
  const joint=asList(obj);
  for(let j=0;j<joint.Count;j++){
   const name=String(childAt(joint,j)?.Name||'');
   if(/^эксцентриковая стяжка/i.test(name))cams++;
   if(/^шкант деревянный/i.test(name))dowels++;
  }
 }
 const valid=cams===dowels&&(check.kind==='end'?cams===0:cams>0);
 if(!valid)throw Error(check.moduleName+' — родная схема крепежа: эксцентриков '+cams+', шкантов '+dowels+'.');
 return {kind:'Крепёж фальшпланки',moduleName:check.moduleName,cams,dowels,verified:true};
}
function verifyTrimFittings(check){
 for(const outline of check.outlines||[])verifyTrimOutline(check.root,outline);
 const result=trimFittings(check);
 if(check.count!=null&&result.cams!==check.count)
  throw Error(check.moduleName+' — в ведомости '+check.count+' пар, в БАЗИС '+result.cams+'. Проверьте длину стыка и параметры схемы.');
 return result;
}
function inspectTrim(root,item){
 const plan=item.wardrobe_trim,kind=WARDROBE_TRIM_SOURCES[item.source_sha256];
 if(!plan||!kind||plan.kind!==kind||!Array.isArray(plan.panels)||!item.cabinet_block)
  throw Error('Неизвестный исходник или неполное описание фальшпланки.');
 const expected=kind==='end'?['end']:kind==='cap'?['face','upright','base']:['face','return'];
 const panels=new Map(),list=asList(root);
 for(let i=0;i<list.Count;i++){
  const child=childAt(list,i);
  if(!child)throw Error('Не прочитан элемент фальшпланки.');
  if(!objectTypeChecker.ObjectIsPanel(child))continue;
  const name=normalizePanelName(child.Name),edges=Number(child.Butts.Count);
  const role=name==='закладная'?(edges===0?'upright':'base'):
   ({'боковая проставка':'return','торцевая стойка':'end','фасад глухой':'face','фальш планка вверх':'face'})[name];
  if(!expected.includes(role)||panels.has(role)||Math.abs(Number(child.Thickness)-18)>.01||
     edges!==({return:3,end:4,face:4,upright:0,base:3})[role])
   throw Error('Не совпали панель или кромка исходника «'+child.Name+'».');
  panels.set(role,{panel:child,points:trimOutline(root,child)});
 }
 if(panels.size!==expected.length||plan.panels.length!==expected.length||
    expected.some(role=>plan.panels.filter(p=>p.role===role).length!==1))
  throw Error('Не совпало число панелей родной фальшпланки.');
 return panels;
}
// Contour element numbers measured on the signed workshop panels. Two faces
// of the cap share a name, yet have different local orientations.
function applyTrimEdges(panel,part) {
 const elements={face:[0,2,3,1],end:[1,3,0,2],return:[1,3,0,2],upright:[0,2,1,3],base:[1,3,0,2]}[part.role];
 const donorCode={face:'1111',end:'1111',return:'0111',upright:'0000',base:'1011'}[part.role];
 const code=part.edge_code,thickness=Number(part.edge_thickness);
 if(!/^[01]{4}$/.test(code)||!Number.isFinite(thickness)||thickness<.4||thickness>3)throw Error('Проверьте ПВХ детали «'+part.name+'».');
 const original=code===donorCode&&thickness===1;
 const expected=elements.filter((_,i)=>code[i]==='1');
 const fitted=Array.from({length:panel.Butts.Count},(_,i)=>panel.Butts.Butts[i]);
 if(original&&fitted.length===expected.length&&expected.every(elem=>
  fitted.some(b=>Number(b.ElemIndex)===elem&&Math.abs(Number(b.Thickness)-1)<.001)))return;
 const front=['face','end','base'].includes(part.role);
 panel.Butts.Clear();
 for(const [i,elem] of elements.entries())if(code[i]==='1'){
  const edge=panel.Butts.Add();
  edge.ElemIndex=elem;edge.Material=front?'ПВХ В цвет фасада\rВ цвет фасада':'ПВХ В цвет корпуса\rЦвет корпуса';
  setEdgeMilling(edge,thickness);edge.Width=22;edge.Sign=front?'В цвет фасада':'в цвет корпуса';
  edge.Overhung=original?50:0;edge.CutIndex=-1;
 }
 if(typeof panel.Build==='function')panel.Build();
 const restored=['0','0','0','0'];
 for(let i=0;i<panel.Butts.Count;i++){
  const edge=panel.Butts.Butts[i],k=elements.indexOf(Number(edge.ElemIndex));
  if(k<0||!millingMatches(edge,millGauge(thickness)))throw Error('Не сохранилась кромка детали «'+part.name+'».');
  restored[k]='1';
 }
 if(restored.join('')!==code)throw Error('Не совпали оклеенные торцы детали «'+part.name+'».');
}
function finishTrim(root,item,before,from,to,log){
 const after=inspectTrim(root,item),checks=[],outlines=[];
 for(const part of item.wardrobe_trim.panels){
  const panel=after.get(part.role).panel;
  const points=targetTrimOutline(before.get(part.role).points,TRIM_PLANES[item.wardrobe_trim.kind],from,to);
  const check={panel,name:part.name,points};
  fitTrimOutline(root,check,log);
  outlines.push(check);
  if(!part.name||!part.material?.name||Number(part.material.thickness)!==18)
   throw Error('Для панели фальшпланки не заданы название и материал 18 мм.');
  const native=materialData.CreateMaterialData(materialNameForBazis(part.material),18);
  if(!native)throw Error('БАЗИС не создал материал детали «'+part.name+'».');
  historyOperations.RegisterObjectChanging(panel,false);
  checks.push(assignVerifiedMaterial(panel,native,part.material,log));
  applyTrimEdges(panel,part);
  assignCatalogueEdges(panel,part.material,log,part);
  setWardrobePanelLabel(panel,part.name,item.cabinet_block.name+' · '+item.name);
  if(hasNote(part.production_note)&&!verifiedObjectNote(panel,normalizedNote(part.production_note),part.name,log).verified)
   throw Error('Не сохранилась заметка детали «'+part.name+'».');
 }
 if(typeof root.Build==='function')root.Build();
 for(const check of outlines)verifyTrimOutline(root,check);
 return {materialChecks:checks,outlines};
}
// The signed D1 has two stretch planes at X=511 and Y=587. Its limits include
// 2 mm around the finished leaf. The four mitred extrusions and the glass have
// their own geometry; a successful ResizeObject on the block only sizes its limits.
const Z1_PLANES = {x:511,y:587};
const Z1_MEMBERS = ['левая стойка','правая стойка','верхняя стойка','нижняя стойка','стекло'];
function z1Members(root){
  const list=asList(root),found=new Map();
  for(let i=0;i<list.Count;i++){
    const obj=childAt(list,i),name=String(obj.Name||'').trim().replace(/^(?:(?:M|Ц|СТ)\d+_)+/u,'').toLowerCase();
    if(!Z1_MEMBERS.includes(name))continue;
    const correctType=name==='стекло'?objectTypeChecker.ObjectIsPanel(obj):objectTypeChecker.ObjectIsExtrusionBody(obj);
    if(!correctType||found.has(name))throw Error('Неверная деталь рамки Z1: '+name);
    found.set(name,obj);
  }
  if(found.size!==Z1_MEMBERS.length)throw Error('В рамке Z1 ожидаются четыре профиля и стекло.');
  return found;
}
function z1Section(profile){
  const lines=[];
  for(let i=0;i<profile.Contour.Count;i++){
    const line=childAt(profile.Contour,i);
    lines.push([line.Pos1.x,line.Pos1.y,line.Pos2.x,line.Pos2.y]);
  }
  if(lines.length!==24||lines.some(line=>!line.every(Number.isFinite)))throw Error('Не прочитано сечение Z1: '+profile.Name);
  return lines;
}
function z1Pose(root,profile){
  return [{x:0,y:0,z:0},{x:0,y:1,z:0},{x:0,y:0,z:1}].map(p=>profilePoint(root,profile,p));
}
function captureZ1(root,before){
  const members=z1Members(root),glass=members.get('стекло');
  const profiles=Z1_MEMBERS.slice(0,4).map((name,i)=>{
    const obj=members.get(name),axis=i<2?'y':'x',length=Number(obj.Thickness);
    if(Math.abs(length-before.size[axis]+4)>.05||!Number.isFinite(length))
      throw Error('Исходная длина профиля Z1: '+name+' · '+length+' мм.');
    return {name,axis,length,pose:z1Pose(root,obj),section:z1Section(obj),material:nativeMaterialName(obj)};
  });
  if(!(Math.abs(Number(glass.Thickness)-4)<=.01)||!nativeMaterialName(glass))throw Error('Не прочитано исходное стекло Z1 4 мм.');
  return {profiles,glassPoints:trimOutline(root,glass),glassMaterial:nativeMaterialName(glass)};
}
function z1Shift(a,b){return {x:a.x-b.x,y:a.y-b.y,z:a.z-b.z};}
function z1Translate(obj,root,point){
  const delta=z1Shift(root.ToGlobal(point),obj.ToGlobal({x:0,y:0,z:0}));
  if(Math.hypot(delta.x,delta.y,delta.z)>.001)obj.TranslateGCS(delta);
}
// Read the finished solid in its own coordinates, independently of the global
// bounding box cache. At the outer lip the long points run 0..L. Nineteen
// millimetres inward, both cut planes shorten the material by 19 mm.
function z1Mitres(obj,section,length,global=false){
  const outer=Math.max(...section.map(line=>Math.max(line[0],line[2]))),lip=[Infinity,-Infinity],inner=[Infinity,-Infinity];
  let inside=true;
  for(let i=0;i<obj.TriListsCount;i++){
    const surface=obj.TriLists[i];
    for(let j=0;j<surface.Count;j++){
      const tri=surface.Triangles[j];
      for(const vertex of [tri.Vertex1,tri.Vertex2,tri.Vertex3]){
        const p=global?obj.ToObject(vertex):vertex;
        const inset=outer-p.x,axial=p.z;
        if(!Number.isFinite(inset)||!Number.isFinite(axial)||inset<-.05||inset>19.05||axial<inset-.07||axial>length-inset+.07)inside=false;
        const end=Math.abs(inset)<.05?lip:Math.abs(inset-19)<.05?inner:null;
        if(end){end[0]=Math.min(end[0],axial);end[1]=Math.max(end[1],axial);}
      }
    }
  }
  const fitted=inside&&Math.abs(lip[0])<.07&&Math.abs(lip[1]-length)<.07&&Math.abs(inner[0]-19)<.07&&Math.abs(inner[1]-length+19)<.07;
  return fitted||(!global&&obj.TriListsCount>0&&z1Mitres(obj,section,length,true));
}
function verifyZ1Member(root,obj,plan){
  const actual=Number(obj.Thickness),pose=z1Pose(root,obj);
  if(!Number.isFinite(actual)||Math.abs(actual-plan.length)>.05||pose.some((p,i)=>distance(p,plan.pose[i])>.05))
    throw Error('Размер или положение Z1: '+obj.Name+' · требуется '+plan.length+' мм, прочитано '+actual+' мм.');
  const section=z1Section(obj);
  if(section.some((line,i)=>line.some((v,j)=>Math.abs(v-plan.section[i][j])>.02))||nativeMaterialName(obj)!==plan.material)
    throw Error('Изменилось сечение или материал Z1: '+obj.Name);
  if(!z1Mitres(obj,section,plan.length))throw Error('Не подтверждены запилы 45° Z1: '+obj.Name+' · '+plan.length+' мм.');
}
function placeZ1Member(root,obj,plan){
  const current=z1Pose(root,obj),expected=plan.pose;
  if([1,2].some(i=>distance(z1Shift(current[i],current[0]),z1Shift(expected[i],expected[0]))>.00001)){
    const z=root.ToGlobal(expected[2]),y=root.ToGlobal(expected[1]),origin=root.ToGlobal(expected[0]);
    obj.OrientGCS(z1Shift(z,origin),z1Shift(y,origin));
  }
  z1Translate(obj,root,expected[0]);
}
// Resizing a single extrusion along its own longitudinal Z keeps its two
// clipping planes with their respective ends, including when the stile is
// vertical, reversed or grows beyond its original length.
function localZ1Member(root,source,plan,originalLength){
  const helper=objects3d.NewBlock('Z1',root);
  let copy;
  try{
    copy=objects3d.CloneObject(source,helper);
    copy.SetDefaultTransform();
    const xs=plan.section.flatMap(l=>[l[0],l[2]]),ys=plan.section.flatMap(l=>[l[1],l[3]]);
    const min={x:Math.min(...xs),y:Math.min(...ys),z:0};
    const size={x:Math.max(...xs)-min.x,y:Math.max(...ys)-min.y,z:originalLength};
    const limits=objects3d.NewLimits('Габаритная рамка',size,helper);
    setObjectPosition(limits,min);
    const block=asList(helper),e=elasticTransformation.LoadElasticParameters(block,true);
    e.planes=[{axis:elasticTransformation.ElasticAxis.z,position:originalLength/2,weight:1}];
    elasticTransformation.SaveElasticParameters(block,e);
    elasticTransformation.ResizeObject(block,{...size,z:plan.length});
    if(Math.abs(copy.Thickness-plan.length)>.01)copy.Thickness=plan.length;
    copy.Build();
    if(!z1Mitres(copy,plan.section,plan.length))throw Error('Зарезы не последовали за локальной плоскостью эластичности.');
    copy.Owner=root;
    placeZ1Member(root,copy,plan);
    verifyZ1Member(root,copy,plan);
    return copy;
  }catch(error){
    if(copy&&asList(root).IndexOf(copy)>=0)objects3d.DeleteObject(copy);
    throw error;
  }finally{objects3d.DeleteObject(helper);}
}
// Hosts which expose the native profile Clip operation can also rebuild the
// two planes directly. Test the finished solid before replacing the source.
function cutZ1Member(root,clean,plan,localError){
  const outside=Math.max(...plan.section.flatMap(l=>[l[0],l[2]])),length=plan.length;
  for(const sign of [1,-1]){
    const part=objects3d.NewExtrusionBody(19,20.5,length,root);
    let accepted=false;
    try{
      if(typeof part.Clip!=='function')throw Error(localError.message);
      part.SetDefaultTransform();
      part.Name=clean.Name;
      part.MaterialName=plan.material;
      part.MaterialWidth=clean.MaterialWidth;
      part.Contour.Clear();
      for(const line of plan.section)part.Contour.AddLine(...line);
      part.Build();
      const k=sign*Math.SQRT1_2;
      part.Clip({x:outside,y:0,z:0},{x:k,y:0,z:k});
      part.Clip({x:outside,y:0,z:length},{x:k,y:0,z:-k});
      part.Build();
      if(!z1Mitres(part,plan.section,length))continue;
      placeZ1Member(root,part,plan);
      verifyZ1Member(root,part,plan);
      accepted=true;
      return part;
    }finally{if(!accepted)objects3d.DeleteObject(part);}
  }
  throw Error('БАЗИС не подтвердил подрезку обоих концов профиля.');
}
function verifyZ1Front(check){
  const members=z1Members(check.root);
  for(const plan of check.profiles)verifyZ1Member(check.root,members.get(plan.name),plan);
  const glass=members.get('стекло');
  if(!(Math.abs(Number(glass.Thickness)-4)<=.01)||nativeMaterialName(glass)!==check.glassMaterial)throw Error('Изменились стекло или толщина 4 мм в '+check.moduleName);
  verifyTrimOutline(check.root,{panel:glass,name:'Стекло Z1',points:check.glassPoints});
  return {moduleName:check.moduleName,kind:'Фасад Z1',width:check.width,height:check.height,profiles:4,glassThickness:4,verified:true};
}
function finishZ1(root,item,snapshot,before,after,source,log){
  const members=z1Members(root),profiles=snapshot.profiles.map(p=>({...p,length:p.length+after.size[p.axis]-before.size[p.axis],
    pose:targetTrimOutline(p.pose,Z1_PLANES,before,after)}));
  const check={z1:true,root,moduleName:item.name,profiles,width:after.size.x-4,height:after.size.y-4,
    glassPoints:targetTrimOutline(snapshot.glassPoints,Z1_PLANES,before,after),glassMaterial:snapshot.glassMaterial};
  let donor;
  try{
    for(let i=0;i<profiles.length;i++){
      const plan=profiles[i],obj=members.get(plan.name);
      historyOperations.RegisterObjectChanging(obj);
      if(Math.abs(Number(obj.Thickness)-plan.length)>.01)obj.Thickness=plan.length;
      placeZ1Member(root,obj,plan);
      obj.Build();
      if(!z1Mitres(obj,plan.section,plan.length)){
        // Work only on the instance. Reload the untouched signed fragment for the
        // original mitres when the host's global elasticity left a cut behind.
        if(!donor){donor=loadWardrobeFragment(source,root,item,log);if(!donor)throw Error('Не открылся исходный фасад Z1.');}
        const clean=z1Members(donor).get(plan.name);
        let replacement;
        try{replacement=localZ1Member(root,clean,plan,snapshot.profiles[i].length);}
        catch(localError){
          try{replacement=cutZ1Member(root,clean,plan,localError);}
          catch(error){throw Error('Z1 · '+obj.Name+' · '+plan.length+' мм: '+error.message);}
        }
        objects3d.DeleteObject(obj);
        members.set(plan.name,replacement);
      }
    }
  }finally{if(donor)objects3d.DeleteObject(donor);}
  const glass=members.get('стекло');
  fitTrimOutline(root,{panel:glass,name:'Стекло Z1',points:check.glassPoints},log);
  root.Build();
  verifyZ1Front(check);
  z1PhysicalParts.set(root,Array.from(members.values()));
  log.push('ФАСАД Z1: '+item.name+' · '+check.width+' × '+check.height+' мм; проверены четыре профиля, оба запила каждого профиля и родное стекло 4 мм.');
  return check;
}
function resizeAndPlace(obj, item, log, shelfPanel, source, host) {
  if(item.kitchen_loft_hardware){
    checkLoftSource(item);
    const datum=item.kitchen_loft_hardware==='spring'?loftSpringDatum(obj,item):
      {anchor:{x:0,y:0,z:0},yaw:0};
    placeByFrame(obj,null,item,log,datum.anchor,datum.yaw);
    return {materialChecks:[],profileChecks:[]};
  }
  if(item.wardrobe_z1_front||item.source_sha256===Z1_FRONT_SHA){
    if(!item.wardrobe_z1_front||item.source_sha256!==Z1_FRONT_SHA||item.target?.depth!==22)throw Error('Некорректный исходный фасад Z1.');
  }
  if(item.wardrobe_gola_mount||item.source_sha256===WARDROBE_GOLA_MOUNT_SHA)return placeWardrobeGolaMount(obj,item,log);
  if(item.wardrobe_handle||item.wardrobe_profile||WARDROBE_DOOR_SOURCES[item.source_sha256]||EDGE_PULL_SOURCE[item.source_sha256])return placeWardrobeDoorHardware(obj,item,log);
  if(item.wardrobe_lira||LIRA_SOURCES[item.source_sha256])return placeLiraProfile(obj,item,log);
  if(item.wardrobe_fitting)return placeWardrobeFitting(obj,item,log,host);
  if(item.wardrobe_rod||ROD_SOURCES[item.source_sha256])return placeWardrobeRod(obj,item,log);
  if(item.aks_kind==='concealed'||PRIME_DRAWER_SOURCES[item.source_sha256])return placePrimeDrawer(obj,item,log);
  if(item.aks_kind||AKS_SOURCES[item.source_sha256]){
    if(AKS_SOURCES[item.source_sha256]!==item.aks_kind||![0,90,180,270].includes(item.rotation))throw Error('Неизвестное крепление AKS или неверный поворот.');
    placeByFrame(obj,null,item,log,{x:0,y:0,z:0});
    return {materialChecks:[],profileChecks:[]};
  }
  if(isWardrobeFoot(item)){
    const desired=vector(item.position,'foot.position');
    obj.SetDefaultTransform();
    objectTransformation.RotateObject(obj,{x:1,y:0,z:0},90,true);
    if(item.rotation)objectTransformation.RotateObject(obj,{x:0,y:1,z:0},-item.rotation,true);
    setObjectPosition(obj,desired);
    if(distance(obj.ToGlobal({x:0,y:0,z:0}),desired)>PLACEMENT_TOLERANCE_MM||
       Math.abs(obj.ToGlobal({x:0,y:0,z:-16}).y-desired.y-16)>PLACEMENT_TOLERANCE_MM)
      throw Error('Опора: не подтверждена ориентация присадки снизу.');
    return {materialChecks:[],profileChecks:[]};
  }
  if(item.source_sha256===MYSTI_12_22_HASH)return placeMystiBelow(obj,item,shelfPanel,log);
  if(item.glass_shelf)return placeGlassShelf(obj,item,log);
  if(item.euro_drill){
    if(item.source_sha256!=='3739ad5d65d64826482ea2d9bcb8bf86db3f3da5c71cfc7d74b2e3733445261f'||item.elastic_resize!==false)
      throw Error('Нужен исходный фрагмент отверстия для еврозапила Ø35 × 20 мм.');
    placeByFrame(obj,null,item,log,{x:0,y:0,z:0});
    return {materialChecks:[],profileChecks:[]};
  }
  if(item.euro_worktop||item.rectangular_worktop)return fitStraightWorktop(obj,item,log);
  if(item.blank)return resizeAndPlaceBlank(obj,item,log);
  if (isPrimeHinge(item) || isSurfacePush(item) || isShelfSupport(item) || JOINT_HASHES.has(item.source_sha256)) {
    placeByFrame(obj,null,item,log,{x:0,y:0,z:0});
    return {materialChecks:[],profileChecks:[]};
  }
  if (isBlankHook(item)) {
    // Source coordinates at the midpoint of the actual two fixings (the service frame is offset).
    const anchor={x:0,y:0,z:-1.3385};
    placeByFrame(obj,null,item,log,anchor);
    return {materialChecks:[],profileChecks:[]};
  }
  const list = asList(obj);
  if (isNativeSocket(item)) {
    obj.SetDefaultTransform();
    const frame = readFrame(list);
    placeByFrame(obj, frame, item, log);
    return { frame, placementFrame: frame, materialChecks: [], profileChecks: [] };
  }
  if (!item.source_default || !item.target) throw new Error('Нет исходных или целевых габаритов');
  obj.SetDefaultTransform();
  if(item.sink_kit)return placeSinkRunner(obj,item,log);
  if(item.runner_article||DIRECT_RUNNERS[item.source_sha256])return placeDirectRunner(obj,item,log);
  const before = readFrame(list);
  const profile = nativeFrameProfile(item);
  const detected = detectAxisMap(before.size, nativeDimensions(item.source_default, profile));
  const map = detected.map;
  log.push('ОСИ ' + item.name + ': ' + fmtMap(map) + ' | local=' + fmtSize(before.size));
  // All verified Martin Forest donors use X=width, Y=height, Z=depth.
  // Permuting positions alone cannot orient a differently-authored donor.
  if (map.width !== 'x' || map.height !== 'y' || map.depth !== 'z' || detected.score > 0.15) {
    throw new Error('Габаритная рамка/оси FR3D не совпадают с исходником: ' + fmtSize(before.size));
  }
  // Resize the full native frame by the requested carcass delta. Never shrink
  // a 320 mm native frame to the 317 mm carcass depth (which would lose 3 mm).
  const target = vector(targetVector(map, nativeDimensions(item.target, profile)), 'target');
  if (target.x <= 0 || target.y <= 0 || target.z <= 0) throw new Error('Некорректный целевой размер');
  const trim=(item.wardrobe_trim||WARDROBE_TRIM_SOURCES[item.source_sha256])?inspectTrim(obj,item):null;
  const z1=item.wardrobe_z1_front?captureZ1(obj,before):null;
  const profileChecks = snapshotNativeProfiles(obj, item, before, target);
  if (distance(before.size, target) > PLACEMENT_TOLERANCE_MM) {
    if (!item.elastic_resize || !elasticTransformation.ObjectIsElasticBlock(list)) {
      throw new Error('Размер отличается, но FR3D не поддерживает эластичное изменение');
    }
    elasticTransformation.ResizeObject(list, target);
    if (typeof obj.Build === 'function') obj.Build();
  }
  const after = fitFractionalTop(obj,item,target,readFrame(list),log);
  if (distance(after.size, target) > PLACEMENT_TOLERANCE_MM) {
    throw new Error('БАЗИС не применил размер: ' + fmtSize(after.size) + ', нужен ' + fmtSize(target));
  }
  const fittedTrim = trim&&finishTrim(obj,item,trim,before,after,log);
  const materialChecks = z1?[]:fittedTrim?fittedTrim.materialChecks:applyProjectMaterials(obj,item,log);
  if(!z1&&!fittedTrim)applyDonorEdging(obj,item,log);
  repairNativeProfiles(profileChecks, after, log);
  if(trim){
    const check={trimFittings:true,root:obj,moduleName:item.name,kind:item.wardrobe_trim.kind,count:item.wardrobe_trim.expected_pairs,outlines:fittedTrim.outlines};
    const actual=trimFittings(check);
    if(check.kind!=='end'){
      const text='Родной крепёж БАЗИС: эксцентрики для плиты 18 мм — '+actual.cams+' шт., шканты 8×35 арт. 39319 — '+actual.dowels+' шт.';
      if(!verifiedObjectNote(obj,text,item.name,log).verified)throw Error('Не удалось сохранить количество крепежа фальшпланки.');
    }
    profileChecks.push(check);
  }
  if(z1)profileChecks.push(finishZ1(obj,item,z1,before,after,source,log));
  const placementFrame = sceneFrame(after, profile);
  profileChecks.push(...fitKitchenLegs(obj,item,placementFrame,log));
  if (profile.rearInsetMm) log.push('РАМКА ' + item.name + ': корпус=' + fmtSize(placementFrame.size) +
    '; с задником=' + fmtSize(after.size) + '; задник=' + profile.rearInsetMm + ' мм');
  placeByFrame(obj, placementFrame, item, log);
  return { frame: after, placementFrame, materialChecks, profileChecks };
}

const CARGO_MIN_BODY = {"0ec91af8c3c52846bc9f52247dbae9b920b707919f64d9e12c390fa8add1b279":600,"0ac4e1b6b2d319e5227a357923458106e9511167949b02d5412e6e42484dc0d7":600,"bcf9fc814733706260bcde8808c943bfe304a0004cd2548b1545da4bd2ec5ef9":600,"0b99b75442f0e176a7664a2e657218918267466f65c3d7dc901f18ab848a6840":624,"67176019419dd7af92b6668f3029a2ce533696a296075fa545a362c2d57fc4f8":600,"c492617a97b75230df38bc2821fc37cba462a808aaf465c8684f9eb8798c4814":600,"96083d50d2c0dc0577d9541ff77a3b1f4c770bcdb9dbc36f0f57f9b0b07268ba":720,"8a45c0613aad0ac837d2492362ff94065f863c7517a9c2f798b0fd5015ce9f24":720};
const WALL_SPECIAL_LIMITS = {"08db1e1e2da4a30fc89ea708c0f5b37da0197beac52de817a93e20fce2bc3d73":[300,600,317.0],"927d73c75156f382dc159f535a7904347292aaac9f4c8f9f973a41b047159d68":[300,600,317.0],"93a91adaa8d5b777a9a7808ae71bb760c048931260ec45615f111a53375cd944":[300,600,317.0],"fb4856b9075084780b2e6e5c5b6a51eca0ba9097a98b603c14cf1209e6280826":[300,600,317.0],"88f382a87df6976406e2fb38f92cd7671294e9661c82cea014228065a5203af1":[300,600,317.0],"793966aa130b425be2a6e4a2e86ec2369663bc67a9676dad43af9ec45ab7010d":[300,600,317.0],"334f54e980a7b121c005485b7b04218b194ed63856ba1e131f32caa3db5a2ec6":[300,600,317.0],"cfcf8f1397fe75a1575521887324c02a1829205dba86259a30e6e0260c15e812":[300,600,317.0],"6ae46fe9b4b940ae52d8e4ba91ff2ab9d75328c5ad48c03383d2bcc1575b57f2":[300,600,317.0],"e1f37ab359356dec40fbc46840d60c8e148cf4fb8900e4b4a6728c982807471b":[300,600,317.0],"89a1ad3dac2c811f37b302cc1b3ccc29cb3e5d908f6b7a74bab23510a2be6633":[300,600,317.0],"b9e90e3116a7941a3872055f428328e35ae5eb531f69d72463b16d4198deb07f":[300,600,317.0],"d64e5f79564252994bad2487cc3ff47995df1b2eae390cccc69595b1bdff4d74":[600,1200,317.0],"be976c839ee1b2bda48b44483d6bc996f8740ceb6648fac78519050e89204b11":[600,1200,317.0],"ea13e87ee665b32e00f08e910922a1c93f8b863bbc293308ee9d69f63cc69340":[600,1200,317.0],"08de7a33f9d4f37d051416bc0ef7fdf0b85413f16d219ae283fe30d8bced3cd5":[600,1200,317.0],"749c7ce2df0343f7398597da2ece57230789b0dfb21327877f9c6815b9b0aeac":[600,1200,317.0],"c6539e0de3d1342f67ec65a3358811ebc83e4fb538094b7de95f99e05f8dc5bb":[600,1200,317.0],"4fabc7072fe1c408cbcbaa97fb0431c8d90d6f0221c301a178f00dad69342249":[800,1000,300.0],"74184f6983e5c1d71809292ef0dd07175637a82331e451769c87eed77b0db432":[800,1000,300.0],"f73104362e5d101a2322b510894ead55fade00f7e2254531035220bf511c77d1":[800,1000,300.0],"1e79fcd6423d708393eba6a5fd7b6ae092f5ff02e69c4988fe4ce7cb99a7a65b":[800,1000,300.0],"3c52f76854c64c3d05e4f3b3e4590b93da8dd5065dd1f8ec15174497ea083996":[800,1000,303],"74586126d685a52eb87dc2e6daa5d26f5add505f72aa42d91c2ff07ab4bcb0a3":[800,1000,303],"de40b1341506358eebc7a40fabd9013a605c23bda300c27ee2a66fd524a92a26":[800,1000,303],"6005ad4c2f5e6656f1a08426b6eadd2c90520a3ffb9919cbf389ed733e5f2bb4":[800,1000,303]};
const OPEN_WALL_SOURCES = new Set(["278a6a830b877c1d9984d1e901ab90a3c73620c35520d1bf7d55930b9f0c1933", "13a68b19bc93a3a48d0c56ee85ae003bf6ede576d3a57716cf4fad63d40fe0cc", "52b413624202a5b22170935a8671e762a010e5fbcbbeb279f4bda61eb1ea9802", "934509b39a14994894ede908427423484e6d68092fdd2c22dff7bcb319d15adc", "d8f4b928da18ca9e703185d608ebfb580e0c8ebe6f90703fa0f4d582666d9e64", "70c93db0d0b6a80259b2abbd0f428a506d4d18954706328e752c9cb4c07345a5", "1b01967daa24941949b6fb27f1e3a2d4b4bf8a9ec19a89353fd50245c75eac8c"]);
const WASTE_SOURCES = new Set(["96083d50d2c0dc0577d9541ff77a3b1f4c770bcdb9dbc36f0f57f9b0b07268ba", "8a45c0613aad0ac837d2492362ff94065f863c7517a9c2f798b0fd5015ce9f24"]);
const OPEN_TALL_SOURCES = new Set(["0f88bf06d3a83274b14045be8038e0572dfa44ee0724f2ad4b502bc0e79dd860", "7804e46e0985b41debc8e6d6529cdabfefd9a7bc7f12a8d7f10ab1e3c9a382a9", "6605c90fe9e48d73c05466bb9650c90912ff12bbc53b333ba90efc940001fc9f", "1d3c4c663a42d3c0d90087f9e899a3e2f30957ff9c134f224442949ec60db912", "dd2d6b26906f467f305002d768a976931bc619d7c99caf9a2863fb0b16facabc", "0737b0adf0525405d33b7a47854fa31aa14e958fad261e2f91f146c1d295c346", "6667341f40848950a69cb505adaa144d689dae96cb638bb213c7b38d64939ce4", "cba171b0c9ece1af1aaa30315b9c1dcd2c04b9d94138204fd0966f958ca326ab"]);
const CARGO_WIDTHS = {"0ec91af8c3c52846bc9f52247dbae9b920b707919f64d9e12c390fa8add1b279":[150,200,300,400],"0ac4e1b6b2d319e5227a357923458106e9511167949b02d5412e6e42484dc0d7":[150,200,300,400],"bcf9fc814733706260bcde8808c943bfe304a0004cd2548b1545da4bd2ec5ef9":[150,200,300,400],"0b99b75442f0e176a7664a2e657218918267466f65c3d7dc901f18ab848a6840":[150,200,300,400],"67176019419dd7af92b6668f3029a2ce533696a296075fa545a362c2d57fc4f8":[200,300,400],"c492617a97b75230df38bc2821fc37cba462a808aaf465c8684f9eb8798c4814":[200,300,400],"96083d50d2c0dc0577d9541ff77a3b1f4c770bcdb9dbc36f0f57f9b0b07268ba":[350,400,450],"8a45c0613aad0ac837d2492362ff94065f863c7517a9c2f798b0fd5015ce9f24":[350,400,450]};
const PULLOUT_DRYER_WIDTHS = {"afefecee12fdf21084dd0cf7f014d83d6e351381825909171da3988aa295f7d6":[600,700,800,900],"b09ee8913055cca2aeb868311dc0e142313413e7c58450badb3249eba334ba46":[600,700,800],"efae0c7055e6ba437774a7736d50468466d2be411adb5e9574e1798bd5396810":[600,700,800,900],"85c150c30ea523a3eab1d3dc1505f977557b07c9133717a8f9733e43a630573c":[600,700,800],"736c6f9b31fd24519236a4a9b6d5d3bd52985a4133363e6994d99d1efab81185":[600,700,800,900],"6c26baab4b7a7bbc1c9b2eecb49112ffd97147ea176f3eb696318bc22b32cf0b":[600,700,800],"8c1edeae68509bcee986c19f00fa7c5566222e9c9160f0f79b8b83c9ee432f2d":[600,700,800,900],"08a67c2cc8b6825cef47ac28eb652f6f93fe241535c6e6ac6743e056f38d693f":[600,700,800],"8a5a8cbca81fbf5d55ea9dbd3c77542f3ca7b90e15e428fc10e68e997f7fc2c1":[600,700,800,900],"627e0250a8e58f5e303fb11c56b4a8b881f53e5b74b5448a11a5dfdc4ce59ba8":[600,700,800,900],"8ae53ff1c32875d047c9c7dc6ad08dd5b4f68730294e2d91576c3ad8593e9f31":[600,700,800],"8001bcb4cbee6ebdea8654ab04c68b5d481115b56eba5b46b2fbdfd5f051b3cf":[600,700,800]};
const DRYER_SOURCE_REVISION = {"id": "bazis.2e5a55692728", "previous": "2e5a55692728b4b74e1e479f507c0bffedd8550224c2412bf637c104c3997396", "current": "6c26baab4b7a7bbc1c9b2eecb49112ffd97147ea176f3eb696318bc22b32cf0b", "file": "НМРШ2-600.З.С 3мм Гвозди. Ящик AQ LineBox.NORWING(1).fr3d"};
function canonicalDryerDonor(item) {
  // The export pins exact bytes. Never replace a donor during import.
  return item;
}
function separateBlumItems(items){
  const ordered=[],points=new Map();
  for(const original of items)for(const item of splitLegacyBlum(original)){
    if(!item.wardrobe_blum_part&&!item.wardrobe_z1_hinge&&!BLUM_SHA.has(item.source_sha256)){ordered.push([item]);continue;}
    isPrimeHinge(item);
    const hinge=BLUM_COMPONENTS[item.hinge_variant],plate=BLUM_COMPONENTS[blumVariant(item.plate_sku,item.finish)];
    const role=item.wardrobe_blum_part,point=item.position||{};
    if(!hinge||hinge[2]!=='hinge'||hinge[1]!==item.finish||!plate||plate[2]!=='plate'||
       (item.hinge_variant==='79T8500'&&(item.plate_sku!=='173L6100'||item.host_blank_id!==item.joined_panel_id?.replace(':door-',':fold-return-door-')))||
       (['71B4500C','71B4500C-mirror','71B453T'].includes(item.hinge_variant)&&item.plate_sku!=='175H3100')||
       (role==='hinge'?hinge:plate)[4]!==item.source_sha256||
       !item.host_blank_id||!item.joined_panel_id||item.host_blank_id===item.joined_panel_id||
       item.mount_blank_id!==(role==='hinge'?item.joined_panel_id:item.host_blank_id)||
       !['left','right'].includes(item.door_side)||![0,90,180,270].includes(item.rotation)||
       ![point.x,point.y,point.z].every(Number.isFinite))
      throw Error('Проверьте источник, привязку и установочную точку петли и планки Blum.');
    const key=JSON.stringify([item.host_blank_id,item.joined_panel_id,item.door_side,item.rotation,point.x,point.y,point.z]);
    if(!points.has(key)){const pair=[];points.set(key,pair);ordered.push(pair);}
    const pair=points.get(key),slot=role==='hinge'?0:1;
    if(pair[slot])throw Error('Повторная деталь Blum на одной точке крепления: '+item.article);
    pair[slot]=item;
  }
  for(const [h,p] of points.values()){
    if(!h||!p||h.hinge_variant!==p.hinge_variant||h.plate_sku!==p.plate_sku||h.finish!==p.finish||
       h.cabinet_block?.id!==p.cabinet_block?.id||h.cabinet_block?.module_key!==p.cabinet_block?.module_key)
      throw Error('Для каждой точки Blum нужны одна выбранная петля и одна выбранная ответная планка.');
  }
  return ordered.flat();
}
function prepareProject(payload, root, roots = [root]) {
  const scan = collectSourceFiles(roots);
  const entries = [], errors = [];
  let missingSources = 0;
  const items=payload.items.some(p=>p.wardrobe_z1_front||p.wardrobe_z1_hinge||p.wardrobe_blum_part)?separateBlumItems(payload.items):payload.items;
  for (const item of items) {
    if(item.kitchen_loft_hardware)checkLoftSource(item);
    const wallSpecial=WALL_SPECIAL_LIMITS[String(item.source_sha256||'').toLowerCase()];
    if(wallSpecial){const t=item.target||{},w=Number(t.width),h=Number(t.height),d=Number(t.depth);if(![w,h,d].every(Number.isFinite)||w<wallSpecial[0]||w>wallSpecial[1]||h<300||h>1400||d<250||d>600){errors.push('Верхний модуль: проверьте ширину и высоту; глубина — 250–600 мм');continue;}}

    if(OPEN_WALL_SOURCES.has(String(item.source_sha256||'').toLowerCase())){
      const t=item.target||{},w=Number(t.width),h=Number(t.height),d=Number(t.depth);
      if(![w,h,d].every(Number.isFinite)||w<300||w>600||h<300||h>2400||d<250||d>600){errors.push('Верхний открытый: 300–600 × 300–2400 × 250–600 мм');continue;}
    }
    if(WASTE_SOURCES.has(String(item.source_sha256||'').toLowerCase())&&Number(item.target?.width)===450&&Number(item.target?.depth)<525){errors.push('GEO X 122849: глубина корпуса от 525 мм');continue;}
    if(OPEN_TALL_SOURCES.has(String(item.source_sha256||'').toLowerCase())){
      const t=item.target||{},w=Number(t.width),h=Number(t.height),d=Number(t.depth);
      if(![w,h,d].every(Number.isFinite)||w<300||w>600||h<1800||h>2800||d<300||d>700){errors.push('Открытый пенал: ширина 300–600, высота 1800–2800, глубина 300–700 мм');continue;}
    }
    const cargoWidths=CARGO_WIDTHS[String(item.source_sha256||'').toLowerCase()];
    if(cargoWidths&&!cargoWidths.includes(Number(item.target?.width))){errors.push('Карго: ширина только '+cargoWidths.join(', ')+' мм');continue;}
    const cargoMin=CARGO_MIN_BODY[String(item.source_sha256||'').toLowerCase()];
    if(cargoMin){
      const body=Number(item.target?.height)-Number(item.construction?.kitchen?.legHeightMm||100),depth=Number(item.target?.depth);
      if(!Number.isFinite(body)||body<cargoMin||body>1000||!Number.isFinite(depth)||depth<510||depth>700){errors.push('Карго: корпус '+cargoMin+'–1000, глубина 510–700 мм');continue;}
    }
    const widths=PULLOUT_DRYER_WIDTHS[String(item.source_sha256||'').toLowerCase()] || (item.source_sha256===DRYER_SOURCE_REVISION.previous?PULLOUT_DRYER_WIDTHS[DRYER_SOURCE_REVISION.current]:null);
    if(widths&&!widths.includes(Number(item.target?.width))){errors.push('Сушка: ширина только '+widths.join(', ')+' мм');continue;}
    const source = resolveSourceFile(root, item, scan);
    if (!source) { missingSources++; errors.push(sourceMismatchMessage(root,item,scan)); }
    else entries.push({ item, source, previous_source_sha256: '' });
  }
  if (errors.length) {
    const unreadable = (scan.unreadable || []).map(entry => entry.path + ' (' + entry.code + ')');
    const hashErrors = scan.hashErrors || [];
    const error = new Error('Проверьте исходные FR3D в библиотеке:\n' + errors.join('\n') +
      '\nПапки поиска:\n' + roots.join('\n') + '\nПросмотрено папок: ' + scan.directories + '\nНайдено FR3D: ' + scan.files.length +
      (unreadable.length ? '\nНе удалось прочитать пути (' + unreadable.length + '):\n' + unreadable.slice(0,10).join('\n') : '') +
      (hashErrors.length ? '\nНе удалось проверить содержимое FR3D:\n' + hashErrors.slice(0,10).join('\n') : '') +
      (scan.truncated ? '\nДостигнут предел обхода папок.' : ''));
    if (missingSources && missingSources === errors.length) error.code = 'MF_LIBRARY_SOURCES_MISSING';
    throw error;
  }
  return { entries, scan };
}

function prepareProjectWithLibrary(payload) {
  let root = libraryRoot();
  if (!root) return null;
  const bundled = typeof __filename === 'string' ? path.join(path.dirname(__filename), 'Модули Martin Forest') : '';
  const kits = typeof __filename === 'string' ? path.join(path.dirname(__filename), 'Martin Forest AKS') : '';
  let roots = uniqueLibraryRoots([root, ...savedLibraryRoots(), bundled, kits]).filter(readableLibraryDirectory);
  const attempted = new Set();
  let added = false;
  while (true) {
    try {
      const prepared = prepareProject(payload, root, roots);
      if (added) rememberLibraryRoot(root, roots);
      return { root, prepared };
    } catch (error) {
      if (error.code !== 'MF_LIBRARY_SOURCES_MISSING') throw error;
      console.log(error.message);
      const selected = libraryRoot(true, 'Martin Forest — выберите папку с недостающими FR3D. Уже выбранные папки сохраняются');
      if (!selected) return null;
      const key = libraryPathKey(selected);
      // Allow a fresh scan after files were copied into the same directory.
      if (attempted.has(key)) throw error;
      attempted.add(key);
      root = selected;
      roots = uniqueLibraryRoots([root, ...roots]);
      added = true;
    }
  }
}

// Native API only. Node tests do not establish compatibility with BAZIS 2025.
const IMPORT_VERSION = IMPORTER_RELEASE + ' LIRA-1707/1708 + Z1 + WARDROBE SURROUNDS + MEZZANINE + DOOR TIP-ON + PRIME DRAWERS + PRIME HINGES + PVC + PANEL MACHINING + WARDROBE BLOCKS + INSET HANDLES + WARDROBE DOORS + RODS + SHELVES + BLANK HOOKS + SOCKETS + MODERN CORPUS + GASLIFT + FRIDGE + UPPER MOUNT RAILS + DEPTH + UPPER VITRINES + CORNERS + BLANKS + NATIVE PROFILES + UNIVERSAL SEARCH + SOURCE PINS + MATERIAL NAMES + NMD2 + XZ0 + MATERIAL CHECK + NOTES + GLASS + TEXTURES';
const IMPORT_SCRIPT_PATH = typeof __filename === 'string' ? __filename : 'Среда не предоставила __filename';
function normalizedNote(value) {
  return String(value == null ? '' : value).replace(/\r\n?/g, '\n');
}
function hasNote(value) { return normalizedNote(value).trim().length > 0; }
function requireNotesAPI() {
  if (typeof objectData === 'undefined' ||
      typeof objectData.SetObjectNotes !== 'function' ||
      typeof objectData.GetObjectNotes !== 'function') {
    throw new Error('Недоступна штатная пара objectData.SetObjectNotes/GetObjectNotes. Запись запрещена.');
  }
}
function existingObjectNotes(obj) {
  requireNotesAPI();
  if (!obj) throw new Error('Нет объекта для чтения заметок.');
  const value = objectData.GetObjectNotes(obj);
  if (typeof value !== 'string') throw new Error('GetObjectNotes вернул не строку; исходные заметки неизвестны.');
  return value;
}
function verifiedObjectNote(obj, note, label, log) {
  const wanted = normalizedNote(note);
  if (!hasNote(wanted)) return { requested: false, verified: false, label };
  const result = { requested: true, verified: false, label, before: null, expected: null };
  let writeAttempted = false;
  try {
    const before = existingObjectNotes(obj);
    result.before = before;
    const normalizedBefore = normalizedNote(before);
    // Preserve every character of the source notes, including outer whitespace.
    const alreadyPresent = normalizedBefore === wanted || normalizedBefore.endsWith('\n\n' + wanted);
    result.expected = alreadyPresent ? before : before + (before ? '\r\n\r\n' : '') + wanted;
    if (!alreadyPresent) {
      historyOperations.RegisterObjectChanging(obj, false);
      writeAttempted = true;
      objectData.SetObjectNotes(obj, result.expected);
    }
    const actual = existingObjectNotes(obj);
    if (normalizedNote(actual) !== normalizedNote(result.expected)) {
      throw new Error('Полный текст GetObjectNotes не совпал: исходные заметки или новое задание изменены.');
    }
    result.verified = true;
    log.push('ЗАМЕТКИ ПРОЧИТАНЫ В ПАМЯТИ: ' + label + (alreadyPresent ? ' (уже присутствовали)' : ' (штатный API)'));
  } catch (error) {
    result.error = String(error && error.message || error);
    if (writeAttempted && result.before !== null) {
      try {
        objectData.SetObjectNotes(obj, result.before);
        if (normalizedNote(existingObjectNotes(obj)) !== normalizedNote(result.before)) {
          throw new Error('исходный текст не совпал');
        }
        result.restoreStatus = 'Исходные заметки восстановлены и прочитаны';
      } catch (restoreError) {
        result.restoreStatus = 'ОШИБКА ВОССТАНОВЛЕНИЯ: ' + String(restoreError && restoreError.message || restoreError);
      }
    }
    log.push('ЗАМЕТКИ ОШИБКА: ' + label + ' — ' + result.error +
      (result.restoreStatus ? '; ' + result.restoreStatus : ''));
  }
  return result;
}
function projectBrief(payload) {
  const items = payload.items || [];
  if (!hasNote(payload.project_note) && !items.some(i => hasNote(i.production_note))) return '';
  const lines = ['MARTIN FOREST / ЗАДАНИЕ КОНСТРУКТОРУ',
    'Проект: ' + String(payload.project_name || 'Без названия')];
  if (payload.exported_at) lines.push('Экспорт: ' + String(payload.exported_at));
  if (hasNote(payload.project_note)) lines.push('ОБЩИЕ УКАЗАНИЯ:\n' + normalizedNote(payload.project_note));
  items.forEach((item, index) => {
    if (hasNote(item.production_note)) lines.push('МОДУЛЬ ' + (index + 1) + ': ' +
      String(item.name || item.source_file || 'Без названия') + '\n' + normalizedNote(item.production_note));
  });
  return lines.join('\n\n');
}
function isServiceFrame(obj) {
  return Boolean(obj && typeof objectTypeChecker !== 'undefined' &&
    typeof objectTypeChecker.ObjectIsLimits === 'function' && objectTypeChecker.ObjectIsLimits(obj) === true);
}
function isUntitledDocument(filename, modelName) {
  const value = String(filename || '').trim();
  if (!value) return true;
  // Some BAZIS builds expose an unsaved document's display title as filename.
  // Actual disk paths, existing files and arbitrary project titles remain blocked.
  if (/[\\/:]/.test(value) || fs.existsSync(value)) return false;
  const stem = value.replace(/\.b3d$/i, '');
  const title = String(modelName || '').trim().replace(/\.b3d$/i, '');
  return /^(?:Модель|Model)\s*\d*$/i.test(stem) && stem.toLowerCase() === title.toLowerCase();
}
function assertEmptyTestModel() {
  requireNotesAPI();
  const model = currentFileData.model, list = model && asList(model);
  const reasons = [];
  if (!model || !list) reasons.push('Текущая модель недоступна.');
  else {
    if (!isUntitledDocument(currentFileData.filename, model.Name)) reasons.push('Открыт файл: ' + String(currentFileData.filename));
    if (hasNote(existingObjectNotes(model))) reasons.push('У общей модели уже есть заметки.');
    const count = Number(list.Count);
    if (!Number.isInteger(count) || count < 0) reasons.push('Не удалось прочитать число объектов.');
    else for (let i = 0; i < count; i++) {
      const obj = childAt(list, i);
      if (!obj || !isServiceFrame(obj)) {
        reasons.push('Есть объект: ' + (obj ? String(obj.Name || 'Без названия') : 'не удалось прочитать объект №' + (i + 1)));
      }
    }
  }
  if (reasons.length) throw new Error('Откройте отдельную НОВУЮ пустую несохранённую модель. Текущий документ не изменён.\n' +
    reasons.join('\n') + '\nДиагностика: имя=' + (model ? String(model.Name || '') : 'нет') +
    '; filename=' + String(currentFileData.filename || '(пусто)') + '; Count=' + (list ? String(list.Count) : 'нет'));
}
// A wardrobe is a movable native block. Templates of individual fittings keep
// their original nested objects, working planes and drilling operations.
function wardrobeChild(meta) {
  if (meta.module_key != null) return {key:'module:'+meta.module_key, name:meta.module_name};
  if (meta.drawer_key != null) return {key:'drawer:'+meta.drawer_key, name:meta.drawer_name};
  return null;
}
function wardrobeBlockPlan(items) {
  const cabinets = new Map();
  for (const item of items) {
    const meta = item.cabinet_block;
    if (meta == null) continue;
    const text = value => typeof value === 'string' && value.trim().length > 0;
    if (!text(meta.id) || !text(meta.name) || !text(meta.part_name) ||
        (meta.drawer_key != null || meta.drawer_name != null) && (!text(meta.drawer_key) || !text(meta.drawer_name)) ||
        (meta.module_key != null || meta.module_name != null) && (!text(meta.module_key) || !text(meta.module_name) || meta.drawer_key != null))
      throw Error('Проверьте название шкафа, детали и вложенного блока в выгрузке.');
    let cabinet = cabinets.get(meta.id);
    if (!cabinet) {
      cabinet = {name:meta.name, children:new Map(), order:Infinity, shared:false};
      cabinets.set(meta.id, cabinet);
    }
    if (cabinet.name !== meta.name) throw Error('Для одного шкафа указаны разные названия.');
    const number=item.assembly_module?.number;
    if(Number.isInteger(number)&&number>0)cabinet.order=Math.min(cabinet.order,number);
    cabinet.shared=Boolean(item.assembly_module?.display_mark);
    const child=wardrobeChild(meta);
    if (child) {
      const existing = cabinet.children.get(child.key);
      if (existing && existing.name !== child.name) throw Error('Для одного вложенного блока указаны разные названия.');
      if (!existing) cabinet.children.set(child.key, {name:child.name});
    }
  }
  if (cabinets.size && (typeof objects3d === 'undefined' || typeof objects3d.NewBlock !== 'function'))
    throw Error('Этот импорт шкафов требует команды БАЗИС objects3d.NewBlock.');
  return new Map([...cabinets].sort((a,b)=>Number(a[1].shared)-Number(b[1].shared)||a[1].order-b[1].order));
}
function createOrderedCabinets(cabinets,model){
  // Allocate roots before importing fragment families; never reorder the actual loading
  // sequence, which places host panels before their fasteners.
  for(const cabinet of cabinets.values()){
    cabinet.obj=objects3d.NewBlock(cabinet.name,model);
    if(!cabinet.obj)throw Error('Не удалось создать блок «'+cabinet.name+'».');
  }
}

function wardrobeOwners(cabinets, meta, model) {
  if (!meta) return [];
  const cabinet = cabinets.get(meta.id);
  if (!cabinet.obj) cabinet.obj = objects3d.NewBlock(cabinet.name, model);
  if (!cabinet.obj) throw Error('Не удалось создать блок шкафа «'+cabinet.name+'».');
  const child=wardrobeChild(meta);
  if (!child) return [cabinet.obj];
  const record=cabinet.children.get(child.key);
  if (!record.obj) record.obj=objects3d.NewBlock(record.name,cabinet.obj);
  if (!record.obj) throw Error('Не удалось создать вложенный блок «'+record.name+'».');
  return [cabinet.obj,record.obj];
}

function cabinetObjectPath(model, objects) {
  let owner = model;
  return objects.map(obj => {
    const index = asList(owner).IndexOf(obj);
    if (!Number.isInteger(index) || index < 0) throw Error('Объект отсутствует в своём блоке.');
    owner = obj;
    return index;
  });
}

function finishWardrobeBlocks(cabinets, model) {
  function prune(record) {
    if (!record.obj) return;
    const list = asList(record.obj);
    for (let i=0; i<list.Count; ++i) if (!isServiceFrame(childAt(list,i))) return;
    objects3d.DeleteObject(record.obj);
    record.obj = null;
  }
  for (const cabinet of cabinets.values()) {
    for (const child of cabinet.children.values()) prune(child);
    prune(cabinet);
  }
  const paths = [];
  for (const cabinet of cabinets.values()) if (cabinet.obj) {
    paths.push(cabinetObjectPath(model, [cabinet.obj]));
    for (const child of cabinet.children.values()) if (child.obj)
      paths.push(cabinetObjectPath(model, [cabinet.obj, child.obj]));
  }
  return paths;
}

function setWardrobePanelLabel(panel,name,ownerName) {
  const property='Узел для бирки';
  historyOperations.RegisterObjectChanging(panel,false);
  panel.Name=name;
  const properties=objectData.GetObjectUserProperties(panel);
  properties.set(property,ownerName);
  objectData.SetObjectUserProperties(panel,properties);
  if(String(panel.Name)!==name||objectData.GetObjectUserProperties(panel).get(property)!==ownerName)
    throw Error('БАЗИС не подтвердил наименование или принадлежность панели для бирки.');
}
function labelWardrobePanel(item, obj, owner) {
  const meta=item.cabinet_block;
  if (!meta || !item.blank && !item.glass_shelf) return obj;
  const panels=[];
  walkPanels(obj,p=>panels.push(p));
  if (panels.length!==1) throw Error('Для бирки детали должна быть найдена одна панель.');
  const panel=panels[0], child=wardrobeChild(meta);
  setWardrobePanelLabel(panel,meta.part_name,child?meta.name+' · '+child.name:meta.name);
  if (objectTypeChecker.ObjectIsPanel(obj)) return obj;

  // Unwrap only a verified plain sheet fragment. Any machining, fasteners or
  // notes at the root of a more complex donor stay together with the panel.
  const old=asList(obj), index=old.IndexOf(panel);
  if (index<0 || hasNote(existingObjectNotes(obj)) || objectData.GetObjectUserProperties(obj).size ||
      objectData.GetObjectAdditionalMaterials?.(obj)?.length) return obj;
  for (let i=0; i<old.Count; ++i)
    if (i!==index && !isServiceFrame(childAt(old,i))) return obj;
  const probes=[{x:0,y:0,z:0},{x:100,y:0,z:0},{x:0,y:100,z:0},{x:0,y:0,z:100}];
  const expected=probes.map(p=>vector(panel.ToGlobal(p),'panel.before'));
  try {
    panel.Owner=owner;
    panel.ReTransform(old,owner);
    if (asList(owner).IndexOf(panel)<0 || probes.some((p,i)=>
        distance(expected[i],vector(panel.ToGlobal(p),'panel.after'))>PLACEMENT_TOLERANCE_MM))
      throw Error('Положение панели при переносе в блок изменилось.');
    objects3d.DeleteObject(obj);
  } catch (error) {
    if (asList(owner).IndexOf(panel)>=0) objects3d.DeleteObject(panel);
    throw error;
  }
  return panel;
}

// Keep a single mounting point atomic even when the CAD host rejects its second FR3D.
// The glass and mirror FR3Ds contain two contour markers in the bonded pad.
// Only touch the inserted, SHA-checked hinge copy. Preserve the pad mesh.
function removeGlueMarkers(obj,log){
  let count=0;
  function clean(part){
    const children=asList(part);
    if(children?.Count){
      for(let i=0;i<children.Count;i++)clean(childAt(children,i));
      return;
    }
    const holes=part.Holes;
    if(!holes?.Count)return;
    const n=Number(holes.Count);
    if(typeof holes.Clear==='function')holes.Clear();
    else if(typeof holes.Delete==='function'){for(let i=n-1;i>=0;i--)holes.Delete(i);}
    else if(typeof holes.Remove==='function'){for(let i=n-1;i>=0;i--)holes.Remove(i);}
    else throw Error('БАЗИС не поддерживает снятие разметки CRISTALLO. Проверьте клеевую площадку.');
    if(holes.Count)throw Error('Не снята разметка CRISTALLO.');
    count+=n;
  }
  clean(obj);
  log.push('CRISTALLO · без сверления, снято меток: '+count);
}
function loadBlumPair(entries,owner,log){
  const created=[];
  try{
    for(const {item,source} of entries){
      log.push('НАЙДЕН: '+item.source_file+' -> '+source);
      const obj=loadWardrobeFragment(source,owner,item,log);
      if(!obj)throw Error('БАЗИС не загрузил '+item.source_file);
      created.push(obj);
      if(asList(owner).IndexOf(obj)<0)throw Error('Деталь Blum не попала в блок шкафа.');
      obj.Name=item.cabinet_block?.part_name||item.name||item.source_file;
      if(item.article==='71B4500C')removeGlueMarkers(obj,log);
      // The separate FR3D hinge is offset by 11.5 mm relative to its H0 plate
      // in the original 79T8500 + 173L6100 assembly.
      placeByFrame(obj,null,item,log,{x:item.article==='79T8500'?-11.5:0,y:0,z:0});
    }
    return created;
  }catch(error){
    for(const obj of created.reverse())objects3d.DeleteObject(obj);
    throw error;
  }
}
const DRAWER_SERVICE_PANELS = new Map([
  ['6d91ddfe3cf9aac9bfbcf999166233bb131b628a4a58240b23d1951f71e73d5c', {name:'наполнение aq linebox',thickness:.1}],
  ['be1af2422f7ece194ad51b11bc04c9777cc40884031fff577f2316eb34e2ad4d', {name:'наполнение aq linebox',thickness:.1}],
  ['3b849cea131f05669af775e849cf31a0ebe0aa6d0cfb0ef009859bf7c316dcdd', {name:'наполнение aq linebox',thickness:.1}],
  ['d13608ff4ebefd7fcf9e4e2a4b8d4eeaf8de0ef73ba18af7899d0a849d00511d', {name:'вертикальная1',thickness:1}],
  ['7663815b9feb96b1dd99a4447577d173e25122e790809b16584e61bccaf1859d', {name:'наполнение aq linebox',thickness:.1}],
]);

for(const [sha,rule] of Object.entries(DIRECT_RUNNERS))if(rule.aqInner)
  DRAWER_SERVICE_PANELS.set(sha,{name:'наполнение aq linebox',thickness:.1});

function assemblyPanels(obj,item,log,helpers) {
  const panels=[];
  walkPanels(obj,panel=>panels.push(panel));
  if(item.sink_kit)return panels.filter(p=>{
    if(Number(p.Thickness)===16)return true;
    if(Number(p.Thickness)!==1||normalizePanelName(p.Name)!=='вертикальная1')throw Error('Неизвестная деталь LEGRABOX под мойку.');
    helpers?.add(p);return false;
  });
  const auxiliary=item.metal_drawer_materials&&DRAWER_SERVICE_PANELS.get(String(item.source_sha256||'').toLowerCase());
  if(!auxiliary)return panels;

  // The workshop supplies only the 16 mm bottom and rear as cut panels for this kit.
  // Keep the donor hardware in the model so it still drills its host panels.
  const boards={metalBottom:0,metalRear:0};
  const real=panels.filter(panel=>{
    const kind=panelMaterialKind(panel.Name,panel,item);
    if(kind==='metalBottom'||kind==='metalRear')boards[kind]++;
    const matchesThickness=Math.abs(Number(panel.Thickness)-auxiliary.thickness)<.01;
    if(!matchesThickness||normalizePanelName(panel.Name)!==auxiliary.name)return true;
    helpers?.add(panel);
    return false;
  });
  if(boards.metalBottom!==1||boards.metalRear!==1)
    throw Error('Не подтверждены дно и задняя стенка шуфляды «'+item.name+'».');
  const excluded=panels.length-real.length;
  if(excluded)log.push('МАРКИРОВКА ШУФЛЯДЫ: '+item.name+' — служебных элементов '+excluded+', в карту присадки не входят.');
  return real;
}

// A drawer front can be an individual blank or part of a library cabinet.
// Use the installed panel axes, not its aspect ratio or the cabinet's yaw.
function drawerFrontGrain(item,panel){
  const key=item.blank_item_id||'';
  if(item.blank){
    if(item.blank.axis!=='front'||!item.sink_drawer_face&&!/(?:^|:)drawer-\d+-\d+-face$/.test(key))return null;
  }else{
    const c=item.construction,name=normalizePanelName(panel.Name);
    if(!c||!/(^| )фасад/.test(name)||!(c.metal_drawers||c.gola_variant?.kind==='drawers'||
        /drawers/.test(c.key||'')||/шуфл|шухл|ящик/.test(name)))return null;
    if(Number(panel.Thickness)<10)return null;
  }
  const up=typeof TextureOrientation==='undefined'?2:TextureOrientation.Vertical;
  const across=typeof TextureOrientation==='undefined'?1:TextureOrientation.Horizontal;
  const origin=panel.ToGlobal({x:0,y:0,z:0});
  const dy=(x,y)=>Math.abs(panel.ToGlobal({x,y,z:0}).y-origin.y);
  if(dy(0,100)>99.9)return up;
  if(dy(100,0)>99.9)return across;
  throw Error('Не удалось определить вертикаль фасада «'+panel.Name+'».');
}

function prepareAssemblyMarks(records, furnitureObjects, log=[], release=null) {
  const furniture=new Set(furnitureObjects),groups=new Map(),helpers=new Set(),parts=[],checks=[];
  const valid=n=>Number.isInteger(n)&&n>=1&&n<=5000;
  let next=1;
  for(const {item} of records){
    const n=item.assembly_module?.number;
    if(valid(n))next=Math.max(next,n+1);
  }
  for(const {obj,item,owners} of records){
    const meta=item.assembly_module,n=meta?.number;
    if(!owners.length&&!furniture.has(obj))continue;
    const shared=/^(?:Ц|СТ)[1-9]\d*$/.test(meta?.display_mark||'')?meta.display_mark:null;
    const key=shared|| (valid(n)?'M'+n:(owners[0]||obj));
    if(!groups.has(key))groups.set(key,{mark:shared||(valid(n)?key:'M'+next++),order:valid(n)?n:next,shared:Boolean(shared),roots:new Set(),panels:new Map(),
      name:item.cabinet_block?.name||meta?.name||item.name||String(obj.Name||'Модуль'),
      width:Number(meta?.width||item.target?.width),reserved:new Set()});
    const group=groups.get(key),panels=assemblyPanels(obj,item,log,helpers);
    group.roots.add(owners[0]||obj);
    for(const panel of panels){
      if(group.panels.has(panel))continue;
      let slot=panels.length===1?meta?.part:null,id=slot?meta?.item:null;
      if(item.sink_kit){
        const part=sinkPartKeys(item)[panels.indexOf(panel)];
        slot=meta.sink_parts[part];id=item.sink_parts[part];
      }else if(item.metal_drawer_materials){
        // A single FR3D contains two drawing parts, sometimes rear first.
        const kind=panelMaterialKind(panel.Name,panel,item);
        if(kind==='metalBottom'){slot=meta?.part;id=item.blank_item_id;}
        if(kind==='metalRear'){
          slot=meta?.rear_part;
          id=item.blank_item_id?.replace(/-bottom$/,'-rear');
        }
      }
      if(!valid(slot)||group.reserved.has(slot))slot=null;
      if(slot)group.reserved.add(slot);
      group.panels.set(panel,{slot,item,id,grain:drawerFrontGrain(item,panel)});
    }
  }

  // A previously issued production package can carry its own drawing
  // codes. Keep them for edge and drilling lookups, never as the ArtPos.
  const issued=new Map();
  for(const row of release?.parts||[]){
    if(!issued.has(row.module))issued.set(row.module,[]);
    issued.get(row.module).push(row.position);
  }
  // Fragment order is unrelated to module order (kits, then loose panels).
  // Only actual boards advance the single counter for this import.
  const modules=Array.from(groups.values()).sort((a,b)=>Number(a.shared)-Number(b.shared)||a.order-b.order);
  const issuedByItem=new Map((release?.parts||[]).map(row=>[row.part_id,row]));
  for(const group of modules){
    const first=parts.length+1;
    const codes=issued.get(group.mark);
    const sb=String(group.name).slice(0,200)+(Number.isFinite(group.width)&&group.width>0?' · Ширина '+group.width+' мм':'');
    const visited=new Set();
    let number=1;
    // Reserve drawing numbers before assigning missing numbers to native
    // boards. In older exports the rear is the gap next to the named bottom.
    for(const data of group.panels.values()){
      while(group.reserved.has(number))number++;
      data.number=data.slot||number++;
    }
    const ordered=Array.from(group.panels.entries()).sort((a,b)=>a[1].number-b[1].number);
    for(const [index,[panel,data]] of ordered.entries()){
      const {item,id}=data;
      data.position=String(first+index);
      const issuedPart=id?issuedByItem.get(id):null;
      data.mark=issuedPart?.position??codes?.[index]??(group.mark+'-'+data.position.padStart(2,'0'));
      const module=issuedPart?.module??group.mark;
      parts.push({panel,mark:data.mark,module,item:id??null,edging:item.edging,rotation:Number(item.rotation||0),
        ...(item.blank?.openings?{openingPath:approvedOpeningOutline(item.blank,item.blank_item_id)}:{})});
    }
    const visit=obj=>{
      if(!obj||visited.has(obj)||isServiceFrame(obj))return;
      visited.add(obj);
      const part=group.panels.get(obj),block=!part&&group.roots.has(obj)&&!objectTypeChecker.ObjectIsPanel(obj);
      const mark=part?.mark??(block?group.mark:null),position=part?.position??mark;
      historyOperations.RegisterObjectChanging(obj,false);
      if(part?.item.assembly_module)obj.Name=group.mark+'_'+String(obj.Name||'Деталь').replace(/^(?:(?:M|Ц|СТ)\d+_)+/u,'');
      // A pinned helper may already carry a position in the donor.
      if(helpers.has(obj)){
        if(obj.Designation)obj.Designation='';
        if(obj.ArtPos)obj.ArtPos='';
      }
      if(part?.grain!=null){
        obj.TextureOrientation=part.grain;
        obj.Build();
      }
      if(block){obj.IsAssemblyUnit=true;obj.MakeAssemblyDrawing=true;obj.MakeExplodedView=true;}
      const properties=objectData.GetObjectUserProperties(obj);
      properties.set('СБ',sb);
      if(mark){
        // Do not call ArrangePositions: ERP settings may merge equal boards
        // or renumber unrelated objects already open in BAZIS.
        obj.Designation=mark;
        obj.ArtPos=position;
        properties.set('Позиция конструктора',mark);
        if(part?.item?.blank && typeof part.item.blank_item_id==='string' && part.item.blank_item_id){
          properties.set('MF.Panel.ID',part.item.blank_item_id);
        }
      }
      objectData.SetObjectUserProperties(obj,properties);
      checks.push({obj,mark,position,sb,block,helper:helpers.has(obj),grain:part?.grain});
      const list=asList(obj);
      for(let i=0;i<Number(list.Count||0);i++)visit(childAt(list,i));
    };
    for(const root of group.roots)visit(root);
    for(const panel of group.panels.keys())if(!visited.has(panel))throw Error('Не найдена деталь «'+panel.Name+'» в '+group.mark+'.');
    if(ordered.length)log.push('ПОЗИЦИИ '+group.mark+': '+first+'–'+parts.length+'. Вертикальных фасадов шуфляд: '+ordered.filter(([,p])=>p.grain!=null).length+'.');
  }
  return {parts,checks};
}

function markEdging(parts,log){
 let count=0;
 for(const {panel,edging} of parts){
  if(!edging||!panel.Butts?.Count)continue;
  const mode={economy:'Эконом',standard:'Средний',premium:'Премиум'}[edging.mode];
  const glue={eva:'EVA',pur:'PUR'}[edging.adhesive];
  if(!mode||!glue)throw Error('Проверьте режим кромления и клей детали «'+panel.Name+'».');
  const fields=objectData.GetObjectUserProperties(panel);
  fields.set('Режим кромления',mode);
  fields.set('Клей кромки',glue);
  objectData.SetObjectUserProperties(panel,fields);
  count++;
 }
 if(count)log.push('КРОМЛЕНИЕ: клей и режим записаны для '+count+' деталей.');
}

function verifyAssemblyMarks(checks) {
  for(const {obj,mark,position,sb,block,helper,grain} of checks){
    if(helper&&(obj.ArtPos||obj.Designation))throw Error('Служебная панель получила позицию «'+obj.Name+'».');
    if(grain!=null&&obj.TextureOrientation!==grain)throw Error('После импорта изменилась текстура фасада «'+obj.Name+'».');
    if(objectData.GetObjectUserProperties(obj).get('СБ')!==sb||
       mark&&(String(obj.ArtPos)!==position||String(obj.Designation)!==mark||
         objectData.GetObjectUserProperties(obj).get('Позиция конструктора')!==mark)||
       block&&(!obj.IsAssemblyUnit||!obj.MakeAssemblyDrawing||!obj.MakeExplodedView))
      throw Error('БАЗИС не сохранил маркировку объекта «'+obj.Name+'».');
  }
}

const RELEASE_EDGE_SIDES={'x-':'Лево','x+':'Право','y-':'Низ','y+':'Верх','z-':'Зад','z+':'Перед'};

function releaseEdges(model,part){
  const {panel,rotation}=part;
  if(!panel.Butts?.Count)return [];
  const geometry=panelEdgeLocations(model,panel,rotation,2);
  return Array.from({length:panel.Butts.Count},(_,i)=>{
    const butt=panel.Butts.Butts[i];
    const sides=geometry?.segments.find(line=>line.elem===Number(butt.ElemIndex))?.sides;
    const side=sides?.length===1?RELEASE_EDGE_SIDES[sides[0]]:null;
    return {butt,side,thickness:Number(butt.Thickness),clip:butt.ClipPanel===true};
  });
}

// Only production panels of this import are eligible. Donor fragments may
// already contain bands, including when no edge layout was overridden.
function applyEdgeMilling(parts){
 const checks=[];
 for(const {panel,openingPath} of parts){
  if(openingPath)verifyOpeningOutline(panel,openingPath);
  if(!panel.Butts?.Count)continue;
  const expected=[];
  let changed=false;
  for(let i=0;i<Number(panel.Butts.Count);i++){
   const edge=panel.Butts.Butts[i],tape=openingPath?.[Number(edge.ElemIndex)]?.tape;
   const gauge=tape||millGauge(edge.Thickness);
   if(tape){
    if(edge.ClipPanel!==true||Math.abs(Number(edge.Thickness)-tape)>.001||Math.abs(Number(edge.Allowance)-tape)>.001)
     throw Error('БАЗИС изменил кромку выреза.');
    expected.push([Number(edge.ElemIndex),tape,true]);
    continue;
   }
   expected.push([Number(edge.ElemIndex),gauge]);
   if(millingMatches(edge,gauge))continue;
   if(!changed)historyOperations.RegisterObjectChanging(panel,false);
   setEdgeMilling(edge,gauge);changed=true;
  }
  if(changed&&typeof panel.Build==='function')panel.Build();
  checks.push({panel,expected});
 }
 return checks;
}

function verifyEdgeMilling(checks,log){
 let count=0;
 for(const {panel,expected} of checks){
  if(Number(panel.Butts.Count)!==expected.length||expected.some(([elem,gauge,explicit],i)=>{
   const e=panel.Butts.Butts[i];
   return Number(e.ElemIndex)!==elem||(explicit?
    !(e.ClipPanel===true&&Math.abs(Number(e.Thickness)-gauge)<.001&&Math.abs(Number(e.Allowance)-gauge)<.001):
    !millingMatches(e,gauge));
  }))throw Error('Проверьте прифуговку и подрезку детали «'+panel.Name+'».');
  count+=expected.length;
 }
 log.push('ПРИФУГОВКА: подрезка и припуск совпадают на '+count+' торцах.');
}

function nativeDrilling(model, parts, release) {
  if(!parts.length)return null;
  const drilling=fastenerOperations.NewHoleDrilling();
  for(const {panel} of parts)drilling.AddBody(panel);
  drilling.AddFasteners(model);
  drilling.DrillHoles();
  const round=v=>Math.round(Number(v)*1e5)/1e5;
  return {schema:1,panels:parts.map(part=>{
    const {panel,module,mark,item}=part;
    const info=drilling.Bodies.FindBodyInfo(panel);
    if(!info)throw Error('БАЗИС не вернул данные панели «'+panel.Name+'».');
    const min=panel.Contour.Min,max=panel.Contour.Max,zMin=Number(panel.GMin.z);
    const size=[round(max.x-min.x),round(max.y-min.y),round(panel.Thickness)];
    if(size.some(v=>!Number.isFinite(v)||v<=0)||!Number.isFinite(zMin))throw Error('Некорректный контур панели.');
    const holes=[];
    for(let i=0;i<info.Holes.Count;i++){
      const h=info.Holes.Items[i],p=h.Position,n=h.Direction,a=panel.ToObject(p);
      const b=panel.ToObject({x:p.x+n.x,y:p.y+n.y,z:p.z+n.z});
      const coords=[a.x-min.x,a.y-min.y,a.z-zMin,b.x-a.x,b.y-a.y,b.z-a.z,h.Diameter,h.Depth].map(round);
      if(coords.some(v=>!Number.isFinite(v))||coords[6]<=0||coords[7]<=0)throw Error('Некорректная присадка панели.');
      const [x,y,z,dx,dy,dz,diameter,depth]=coords;
      holes.push({x,y,z,dx,dy,dz,diameter,depth});
    }
    return {mark,module,item,name:String(panel.Name).replace(/^(?:(?:M|Ц|СТ)\d+_)+/u,'').slice(0,250),
      material:String(panel.MaterialName||'').slice(0,250),size,holes,
      ...(release?{edges:releaseEdges(model,part).map(({side,thickness,clip})=>({side,thickness,clip}))}:{})};
  })};
}

function fittingReference(item,index){
  if(!item||!Number.isInteger(index)||index<0||!item.source_sha256||
     ![item.wardrobe_fitting,item.wardrobe_lira,item.wardrobe_gola_mount,item.wardrobe_handle,item.wardrobe_profile,
       item.wardrobe_rod,item.aks_kind,item.wardrobe_blum_part,item.kitchen_loft_hardware].some(Boolean))return '';
  return JSON.stringify([index,String(item.source_sha256),String(item.host_blank_id||item.joined_panel_id||item.cabinet_block?.key||'')]);
}

function tagFittingSources(records,payload,log){
 if(payload.assembly_delivery||payload.production_release)return;
 const index=new Map(payload.items.map((row,i)=>[row,i]));
 for(const {item,obj} of records){
  const key=fittingReference(item,index.get(item));
  if(!key||!obj)continue;
  try{
   const properties=objectData.GetObjectUserProperties(obj);
   if(properties.has('MF.Fitting.Source'))continue;
   historyOperations.RegisterObjectChanging(obj,false);
   properties.set('MF.Fitting.Source',key);
   objectData.SetObjectUserProperties(obj,properties);
  }catch{log.push('ВНИМАНИЕ: проверьте фурнитуру вручную · '+String(item.name||index.get(item)));}
 }
}

// Bind the saved fragment to its original occurrence. Equal SKUs on other
// shelves must not satisfy this occurrence's count or its drilling check.
function tagWardrobeSources(records,payload,log){
 if(!Array.isArray(payload.wardrobe_ids)||!payload.wardrobe_ids.length)return;
 const ids=new Set(payload.wardrobe_ids);
 for(const {item,obj} of records){
  if(!obj||item.blank_item_id||item.blank||!Number.isSafeInteger(item.index)||!item.source_sha256)continue;
  const group=id=>typeof id==='string'&&ids.has(id.slice(0,id.lastIndexOf(':')));
  if(!ids.has(item.cabinet_block?.id)&&!group(item.host_blank_id)&&!group(item.joined_panel_id)&&!group(item.shelf_blank_id))continue;
  try{
   const properties=objectData.GetObjectUserProperties(obj);
   historyOperations.RegisterObjectChanging(obj,false);
   properties.set('MF.191',item.index+'/'+item.source_sha256);
   objectData.SetObjectUserProperties(obj,properties);
  }catch{log.push('Сверьте метку фурнитуры · '+String(item.name||item.index));}
 }
}
function importProject(prepared, root, payload) {
  const brief = projectBrief(payload);
  const log = ['ИМПОРТЁР: Martin Forest ' + IMPORT_VERSION, 'СКРИПТ: ' + IMPORT_SCRIPT_PATH,
    'SHA-256 СКРИПТА: ' + (sha256File(IMPORT_SCRIPT_PATH) || 'НЕ ПОЛУЧЕН'), 'ПАПКИ ПОИСКА: ' + (prepared.scan?.roots || [root]).join(' | '),
    'ПРОСМОТРЕНО ПАПОК: ' + (prepared.scan?.directories ?? 'нет данных') + '; FR3D: ' + (prepared.scan?.files?.length ?? 'нет данных')];
  for (const entry of prepared.scan?.unreadable || []) log.push('ВНИМАНИЕ: недоступен путь ' + entry.path + ' (' + entry.code + ')');
  const noteChecks = [], liveChecks = [], importedObjects = [], furnitureObjects = [], liveMaterials = [], liveProfiles = [], liveGolaMounts = [];
  const cabinets=wardrobeBlockPlan(payload.items), assemblyRecords=[];
  createOrderedCabinets(cabinets,currentFileData.model);
  const loadedBlanks=new Set(),mystiShelves=new Map(),liveRails=[];
  const hostPanels=new Map(payload.items.filter(i=>i.blank_item_id).map(i=>[i.blank_item_id,i]));
  const requiredShelves=new Set(payload.items.filter(i=>i.source_sha256===MYSTI_12_22_HASH).map(i=>i.shelf_blank_id));
  let loaded = 0, failed = 0;
  const notesRequested = payload.items.filter(i => hasNote(i.production_note)).length + (brief ? 1 : 0);
  for (let index = 0; index < prepared.entries.length; index++) {
    const entry = prepared.entries[index], item = entry.item;
    const label = 'МОДУЛЬ ' + (index + 1) + ': ' + (item.name || item.source_file);
    if(item.wardrobe_blum_part==='hinge'){
      const start=index,pair=[entry,prepared.entries[++index]];
      let objects=[];
      try{
        if(!loadedBlanks.has(item.host_blank_id)||!loadedBlanks.has(item.joined_panel_id))throw Error('Не импортированы фасад или опорная стойка Blum.');
        const owners=wardrobeOwners(cabinets,item.cabinet_block,currentFileData.model);
        const owner=owners.length?owners[owners.length-1]:currentFileData.model;
        objects=loadBlumPair(pair,owner,log);
        const checks=[];
        for(let slot=0;slot<2;slot++){
          const part=pair[slot].item,obj=objects[slot];
          if(!hasNote(part.production_note))continue;
          const result=verifiedObjectNote(obj,'MARTIN FOREST / УКАЗАНИЯ ПО МОДУЛЮ\n'+normalizedNote(part.production_note),part.name,log);
          Object.assign(result,{itemIndex:start+slot,sourceFile:part.source_file,sourceSha256:part.source_sha256,objectName:String(obj.Name)});
          checks.push({obj,result,owners});
        }
        noteChecks.push(...checks.map(c=>c.result));liveChecks.push(...checks);importedObjects.push(...objects);loaded+=2;
        pair.forEach(({item},i)=>assemblyRecords.push({obj:objects[i],item,owners}));
      }catch(error){
        for(const obj of objects.reverse())objects3d.DeleteObject(obj);
        failed+=2;log.push('ОШИБКА: '+label+' и ответная планка '+item.plate_sku+' — '+error.message);
        for(const [slot,{item:part}] of pair.entries())if(hasNote(part.production_note))noteChecks.push({label:part.name,itemIndex:start+slot,requested:true,verified:false,error:error.message});
      }
      continue;
    }
    let obj;
    try {
      if((item.kitchen_loft_hardware||item.wardrobe_fitting||item.wardrobe_lira||item.wardrobe_handle||item.wardrobe_gola_mount||item.wardrobe_profile||item.wardrobe_rod||item.aks_kind||isPrimeHinge(item)||isSurfacePush(item)||JOINT_HASHES.has(item.source_sha256))&&(!loadedBlanks.has(item.host_blank_id)||!loadedBlanks.has(item.joined_panel_id)))throw Error('Не импортирована деталь стыка.');
      if(item.cargo_face_id&&!loadedBlanks.has(item.cargo_face_id))throw Error('Не импортирован фасад выдвижной колонны.');
      if(isShelfSupport(item)&&(!loadedBlanks.has(item.host_blank_id)||!loadedBlanks.has(item.shelf_blank_id)))throw Error('Не импортирована полка или её опорная стойка.');
      if(isWardrobeFoot(item)&&!loadedBlanks.has(item.host_blank_id))throw Error('Не импортирована деталь для опоры.');
      if(isBlankHook(item)&&!loadedBlanks.has(item.host_blank_id))throw Error('Опорная заготовка не импортирована.');
      log.push('НАЙДЕН: ' + item.source_file + ' -> ' + entry.source);
      const owners=wardrobeOwners(cabinets,item.cabinet_block,currentFileData.model);
      const owner=owners.length?owners[owners.length-1]:currentFileData.model;
      obj = loadWardrobeFragment(entry.source, owner, item, log);
      if (!obj) throw new Error('БАЗИС не загрузил FR3D');
      if (owners.length && asList(owner).IndexOf(obj)<0) throw Error('Фрагмент не попал в блок шкафа.');
      obj.Name = item.cabinet_block?.part_name || item.name || item.source_file;
      const placement = resizeAndPlace(obj, item, log, mystiShelves.get(item.shelf_blank_id), entry.source, hostPanels.get(item.host_blank_id));
      obj = labelWardrobePanel(item,obj,owner);
      if(item.blank?.axis==='horizontal'&&requiredShelves.has(item.blank_item_id)){
        walkPanels(obj,panel=>mystiShelves.set(item.blank_item_id,panel));
      }
      if (hasNote(item.production_note)) {
        const result = verifiedObjectNote(obj, 'MARTIN FOREST / УКАЗАНИЯ ПО МОДУЛЮ\n' +
          normalizedNote(item.production_note), label, log);
        result.itemIndex = index;
        result.sourceFile = item.source_file;
        result.sourceSha256 = item.source_sha256 || '';
        result.objectName = String(obj.Name);
        noteChecks.push(result);
        liveChecks.push({obj,result,owners});
      }
      importedObjects.push(obj);
      assemblyRecords.push({obj,item,owners});
      if ((item.blank||item.glass_shelf||item.wardrobe_z1_front) && item.blank_item_id) loadedBlanks.add(item.blank_item_id);
      if(item.wardrobe_trim)for(const part of item.wardrobe_trim.panels)loadedBlanks.add(part.blank_item_id);
      if (!item.euro_drill && !item.kitchen_loft_hardware && !item.wardrobe_fitting && !item.wardrobe_lira && !item.wardrobe_gola_mount && !item.wardrobe_handle && !item.wardrobe_profile && !item.wardrobe_rod && !item.aks_kind && !isPrimeHinge(item) && !isSurfacePush(item) && !isWardrobeFoot(item) && !isNativeSocket(item) && !isBlankHook(item) && !isShelfSupport(item) && !JOINT_HASHES.has(item.source_sha256)) furnitureObjects.push(obj);
      liveProfiles.push(...(placement.profileChecks || []));
      liveRails.push(...(placement.railChecks || []));
      liveGolaMounts.push(...(placement.golaMountChecks || []));
      for (const check of placement.materialChecks) liveMaterials.push({ ...check, moduleName: item.name });
      loaded++;
    } catch (e) {
      failed++;
      log.push('ОШИБКА: ' + label + ' — ' + e.message);
      if (hasNote(item.production_note)) noteChecks.push({ label, itemIndex: index,
        requested: true, verified: false, error: 'Модуль не импортирован: ' + e.message });
      if (obj) {
        try { objects3d.DeleteObject(obj); }
        catch (cleanupError) { throw new Error('Не удалось удалить ошибочный тестовый модуль: ' + cleanupError.message); }
      }
    }
  }
  const blockPaths=finishWardrobeBlocks(cabinets,currentFileData.model);
  let marks={checks:[],parts:[]},millChecks=[],markError='',drillingReport=null;
  try {
    marks=prepareAssemblyMarks(assemblyRecords,furnitureObjects,log,payload.production_release);
    tagFittingSources(assemblyRecords,payload,log);
    tagWardrobeSources(assemblyRecords,payload,log);
    markEdging(marks.parts,log);
    millChecks=applyEdgeMilling(marks.parts);
  }
  catch(error) { markError=String(error.message||error);log.push('ОШИБКА МАРКИРОВКИ: '+markError); }
  // Indices are stable after removal of failed fragments and their empty blocks.
  for (const {obj,result,owners} of liveChecks) {
    try {
      result.objectPath=cabinetObjectPath(currentFileData.model,[...owners,obj]);
      if (result.objectPath.length===1) result.objectIndex=result.objectPath[0];
      result.objectPathNames=[...owners,obj].map(node=>String(node.Name));
    } catch (error) {
      result.locatorError=String(error.message||error);
      log.push('ВНИМАНИЕ: не удалось определить путь детали «'+result.objectName+'» для повторного открытия.');
    }
  }
  let assemblyPlacement;
  try { assemblyPlacement = alignAssemblyXZ(importedObjects, ASSEMBLY_LEFT_X_MM, ASSEMBLY_MIN_Z_MM, log, furnitureObjects); }
  catch (error) {
    assemblyPlacement = { applied: false, targetX: ASSEMBLY_LEFT_X_MM, targetZ: ASSEMBLY_MIN_Z_MM, error: String(error.message || error) };
    log.push('ОШИБКА ПРИВЯЗКИ СБОРКИ: ' + assemblyPlacement.error);
  }
  let modelResult = { requested: false, verified: false };
  if (brief) {
    modelResult = loaded ? verifiedObjectNote(currentFileData.model, brief, 'ОБЩАЯ МОДЕЛЬ', log) :
      { label: 'ОБЩАЯ МОДЕЛЬ', requested: true, verified: false, error: 'Нет загруженных модулей' };
    noteChecks.push(modelResult);
    if (loaded) liveChecks.push({ obj: currentFileData.model, result: modelResult });
  } else log.push('ВНИМАНИЕ: в выбранном экспорте нет заметок. Проверять сохранность нечего.');
  historyOperations.CommitCurrentChanges('Martin Forest ' + IMPORT_VERSION + ' — импорт и заметки');
  if(liveRails.length){
    try{
      liveRails.forEach(checkHangerRail);
      log.push('МОНТАЖНЫЕ ШИНЫ AKS 123728 ПОСЛЕ COMMIT: '+liveRails.length+' шт. Проверено.');
    }catch(error){markError=String(error.message||error);log.push('ОШИБКА ПРОВЕРКИ ШИН: '+markError);}
  }
  if(!markError&&millChecks.length){
    try {verifyEdgeMilling(millChecks,log);}
    catch(error){markError=String(error.message||error);log.push('ОШИБКА ПРИФУГОВКИ: '+markError);}
  }
  if(!markError&&marks.checks.length){
    try { verifyAssemblyMarks(marks.checks);log.push('МАРКИРОВКА: '+marks.parts.length+' деталей, поля СБ проверены.'); }
    catch(error) { markError=String(error.message||error);log.push('ОШИБКА МАРКИРОВКИ: '+markError); }
  }
  if(!failed&&!markError&&!assemblyPlacement.error){
    try { drillingReport=nativeDrilling(currentFileData.model,marks.parts,payload.production_release); }
    catch(error) { log.push('ОШИБКА КАРТЫ ПРИСАДКИ: '+String(error.message||error)); }
  }
  const materialChecks = liveMaterials.map(check => {
    const result = { moduleName: check.moduleName, panelName: String(check.panel.Name || ''),
      expected: check.expected, expectedThickness: check.thickness, verified: false };
    try {
      result.actual = nativeMaterialName(check.panel);
      result.actualThickness = Number(check.panel.Thickness);
      if (!sameMaterialName(result.actual, result.expected) || !Number.isFinite(result.actualThickness) || Math.abs(result.actualThickness-check.thickness) > 0.01)
        throw new Error('Материал или толщина изменились после Commit');
      result.verified = true;
    } catch (error) {
      result.error = String(error.message || error);
      log.push('ОШИБКА МАТЕРИАЛА: ' + result.moduleName + ' / ' + result.panelName + ' — ' + result.error);
    }
    return result;
  });
  const profileChecks = liveProfiles.map(check => {
    try { if(check.kitchenLeg)return verifyKitchenLeg(check);if(check.z1)return verifyZ1Front(check);if(check.trimFittings)return verifyTrimFittings(check);if(check.machining)return verifyPanelMachining(check);return check.edgeGrip?verifyEdgeGripGroove(check):verifyNativeProfile(check); }
    catch (error) {
      const message = String(error.message || error);
      log.push("ОШИБКА ПРОФИЛЯ ПОСЛЕ COMMIT: " + check.moduleName + " — " + message);
      return {moduleName:check.moduleName, path:check.names, verified:false, error:message};
    }
  });
  for(const check of liveGolaMounts){
    const p=check.position;
    try{
      const position={x:p.x+(assemblyPlacement.shiftX||0),y:p.y,z:p.z+(assemblyPlacement.shiftZ||0)};
      profileChecks.push(verifyWardrobeGolaMount({...check,position}));
    }catch(error){
      log.push('ОШИБКА КРЕПЛЕНИЯ Gola 118236: '+error.message);
      profileChecks.push({article:'118236',verified:false,error:String(error.message)});
    }
  }
  // Commit is not disk persistence. Read the complete text again after commit.
  for (const check of liveChecks) {
    if (!check.result.verified) continue;
    try {
      if (normalizedNote(existingObjectNotes(check.obj)) !== normalizedNote(check.result.expected)) {
        throw new Error('Полный текст изменился после CommitCurrentChanges');
      }
    } catch (error) {
      check.result.verified = false;
      check.result.error = String(error && error.message || error);
      log.push('ЗАМЕТКИ ОШИБКА: ' + check.result.label + ' — ' + check.result.error);
    }
  }
  return { loaded, failed, log, brief, notesRequested, noteChecks, blockPaths, assemblyPlacement, materialChecks, profileChecks, markError, drillingReport,
    profileErrors: profileChecks.filter(c=>!c.verified).length,
    modelObjectCount: Number(asList(currentFileData.model).Count),
    notesVerified: noteChecks.filter(c => c.verified).length,
    materialErrors: log.filter(line => line.startsWith('ОШИБКА МАТЕРИАЛА:')).length,
    modelNotesVerified: modelResult.verified,
    persistenceStatus: 'NOT_TESTED_SAVE_CLOSE_REOPEN_REQUIRED' };
}
function writeEvidence(filename, content) {
  fs.writeFileSync(filename, content, { encoding: 'utf8', flag: 'wx' });
  if (fs.readFileSync(filename, 'utf8') !== content) throw new Error('Проверка записанного файла не пройдена: ' + filename);
  return filename;
}
function saveAssemblyDrilling(project, result, runId) {
  const report=result.drillingReport;
  delete result.drillingReport;
  if(!report)return;
  if(project.payload.production_release){
    if(!/^[a-f0-9]{64}$/.test(project.sourceHash||''))throw Error('Не найдена контрольная сумма выпуска.');
    report.export_sha256=project.sourceHash;
  }
  const filename=project.filename.replace(/\.json$/i,'')+'.'+runId+'.mf-drilling.json';
  writeEvidence(filename,JSON.stringify(report));
  result.drillingFile=filename;
  result.log.push('КАРТА ПРИСАДКИ: '+report.panels.length+' панелей из модели БАЗИС.');
  const delivery=project.payload.assembly_delivery;
  if(!delivery||result.failed||result.markError||result.materialErrors||result.profileErrors||
     result.catalogueCheck?.failed||result.worktopAllowanceCheck?.failed)return;
  if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(delivery.order)||
     !/^[A-Za-z0-9_-]{43}$/.test(delivery.token))throw Error('Неверные данные передачи присадки.');
  const system=process.env.SystemRoot||'C:/Windows',curl=path.join(system,'System32','curl.exe');
  const origin='https://www.martinforest.by',file=filename.replace(/\\/g,'/');
  const config=[
    'url = "'+origin+'/api/v2/assembly-native/'+delivery.order+'"',
    'header = "Origin: '+origin+'"',
    'header = "Content-Type: application/json"',
    'header = "Authorization: Bearer '+delivery.token+'"',
    'data-binary = '+JSON.stringify('@'+file)
  ].join('\n');
  const sent=require('child_process').spawnSync(curl,['--config','-','--silent','--max-time','18',
    '--connect-timeout','6','--output','NUL','--write-out','%{http_code}'],
    {input:config,encoding:'utf8',windowsHide:true,timeout:20000,maxBuffer:16384});
  const http=String(sent.stdout||'').trim();
  if(sent.status!==0||http!=='204')throw Error('Сайт не подтвердил получение присадки (HTTP '+(/^[1-5]\d\d$/.test(http)?http:'недоступен')+'). Файл сохранён рядом с заказом.');
  result.log.push('КАРТА ПРИСАДКИ: принята сайтом для альбома заказа.');
}
function saveHandoffText(projectFilename, brief, runId) {
  if (!brief) return '';
  const filename = projectFilename.replace(/\.json$/i, '') + '.' + runId + '.mf-notes.txt';
  return writeEvidence(filename, '\uFEFF' + normalizedNote(brief).replace(/\n/g, '\r\n') + '\r\n');
}
function saveImportLog(projectFilename, result, runId) {
  const prefix = projectFilename.replace(/\.json$/i, '') + '.' + runId;
  const diagnostics = JSON.stringify({ format: 'martin-forest-notes-evidence-v1', version: IMPORT_VERSION,
    time: new Date().toISOString(), ...result }, null, 2);
  writeEvidence(prefix + '.notes-evidence.json', diagnostics);
  return writeEvidence(prefix + '.import-v9_4_3.log.txt', '\uFEFFMartin Forest ' + IMPORT_VERSION + '\r\n' +
    'Заметки прочитаны в памяти: ' + result.notesVerified + '/' + result.notesRequested + '\r\n' +
    'Сохранение/закрытие/повторное открытие B3D: НЕ ПРОВЕРЕНО\r\n' + result.log.join('\r\n'));
}
function readNotesForDisplay(result) {
  // The window displays native readback, never the JSON under a success heading.
  const lines = [], errors = [];
  const append = (obj, label, expectedCheck) => {
    try {
      const value = existingObjectNotes(obj);
      if (expectedCheck && expectedCheck.verified && normalizedNote(value) !== normalizedNote(expectedCheck.expected)) {
        throw new Error('Текст изменился после проверки импорта.');
      }
      if (hasNote(value)) lines.push(label, ...normalizedNote(value).split('\n'), '');
      else if (expectedCheck && expectedCheck.requested) throw new Error('Заметка объекта пуста.');
    } catch (error) {
      const message = label + ': ' + String(error.message || error);
      errors.push(message);
      lines.push(label, 'ОШИБКА ЧТЕНИЯ — ' + String(error.message || error), '');
    }
  };
  const checks = result.noteChecks || [];
  append(currentFileData.model, 'ОБЩАЯ МОДЕЛЬ', checks.find(c => c.itemIndex == null));
  const blocks=new Set((result.blockPaths||[]).map(path=>path.join('/')));
  const expected=new Map();
  for (const c of checks) {
    const p=c.objectPath || (Number.isInteger(c.objectIndex)?[c.objectIndex]:null);
    if (p && c.itemIndex!=null) expected.set(p.join('/'),c);
  }
  let visibleModuleIndex=0;
  function readLevel(owner, prefix, names) {
    const list=asList(owner), count=Number(list.Count);
    if (!Number.isInteger(count) || count<0) {errors.push('Не удалось прочитать состав блока.');return;}
    for (let i=0;i<count;i++) {
      const obj=childAt(list,i);
      if (isServiceFrame(obj)) continue;
      const path=prefix.concat(i), key=path.join('/');
      const branch=names.concat(obj?String(obj.Name||'Без названия'):'Объект недоступен');
      if (obj && blocks.has(key)) {readLevel(obj,path,branch);continue;}
      visibleModuleIndex++;
      const check=expected.get(key);
      expected.delete(key);
      if (check && check.objectPathNames?.some((name,j)=>name!==branch[j])) {
        errors.push('Название или путь детали изменились: '+branch.join(' / '));
        continue;
      }
      append(obj,'МОДУЛЬ '+(check?check.itemIndex+1:visibleModuleIndex)+': '+branch.join(' / '),check);
    }
  }
  readLevel(currentFileData.model,[],[]);
  for (const check of expected.values()) errors.push('Не найдена деталь с заметкой: '+check.objectName);
  if (!lines.length) lines.push('В импортированной модели нет заметок.');
  return { lines, errors };
}
function showNotesWindow(summaryLines, noteLines) {
  const lines = [...summaryLines, '', 'ЗАМЕТКИ, ПРОЧИТАННЫЕ ИЗ БАЗИС', '', ...noteLines];
  let form = null;
  try {
    if (!UI.components || typeof UI.components.NewForm !== 'function' ||
        typeof UI.components.NewListBox !== 'function' || typeof UI.components.NewButton !== 'function' ||
        typeof execution === 'undefined' || typeof execution.ContinueExecution !== 'function' ||
        typeof execution.FinishExecution !== 'function') {
      throw new Error('Компоненты формы недоступны в этой версии API.');
    }
    form = UI.components.NewForm();
    form.Caption = 'Martin Forest — Заметки';
    form.Width = 960; form.Height = 680; form.Left = 60; form.Top = 40;
    const close = UI.components.NewButton(form, form);
    close.Caption = 'Закрыть заметки'; close.Height = 38; close.Align = UI.constants.align.bottom;
    const list = UI.components.NewListBox(form, form);
    list.Align = UI.constants.align.client;
    list.Sorted = false;
    list.ScrollWidth = lines.reduce((width, line) => Math.max(width, String(line).length * 10), 900);
    for (const line of lines) list.Items.Add(String(line));
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      execution.FinishExecution();
    };
    close.OnClick = () => { form.Visible = false; finish(); };
    form.OnClose = () => { finish(); };
    form.Show();
    execution.ContinueExecution();
    return 'form';
  } catch (error) {
    if (form) { try { form.Visible = false; } catch (_) {} }
    console.log('Окно заметок: используется резервный диалог. ' + String(error.message || error));
    // If custom forms are unsupported, still show all text automatically in bounded pages.
    const pages = []; let page = [];
    for (const originalLine of lines) {
      const value = String(originalLine);
      const segments = value.match(/.{1,110}/gu) || [''];
      for (const segment of segments) {
        page.push(segment);
        if (page.length === 24) { pages.push(page.join('\n')); page = []; }
      }
    }
    if (page.length) pages.push(page.join('\n'));
    for (let i = 0; i < pages.length; i++) {
      UI.dialogs.MessageBox('Martin Forest — Заметки (' + (i + 1) + '/' + pages.length + ')\n\n' + pages[i]);
    }
    return 'message';
  }
}
(function main() {
  let notesFilename = '';
  try {
    const project = loadProjectFile();
    if (!project) return;
    const runId = new Date().toISOString().replace(/[:.]/g, '-') + '-' + Math.random().toString(16).slice(2, 10);
    // Fail closed BEFORE API probing, donor discovery or any model changes.
    const brief = projectBrief(project.payload);
    notesFilename = saveHandoffText(project.filename, brief, runId);
    assertEmptyTestModel();
    const selectedLibrary = prepareProjectWithLibrary(project.payload);
    if (!selectedLibrary) return;
    const { root, prepared } = selectedLibrary;
    // The empty model is already open. Do not call NewModel, which discards unsaved work.
    const result = importProject(prepared, root, project.payload);
    result.selectedExport = project.filename;
    result.exportSelection = project.automatic ? 'LATEST_DOWNLOAD' : 'FILE_DIALOG_FALLBACK';
    try { saveAssemblyDrilling(project,result,runId); }
    catch(error) { result.log.push('ВНИМАНИЕ: '+String(error.message||error)); }
    const display = readNotesForDisplay(result);
    for (const error of display.errors) result.log.push('ОШИБКА ЧТЕНИЯ ОКНА ЗАМЕТОК: ' + error);
    let logFilename = '', evidenceError = '';
    try { logFilename = saveImportLog(project.filename, result, runId); }
    catch (e) { evidenceError = 'ОШИБКА СОХРАНЕНИЯ ДИАГНОСТИКИ: ' + e.message; result.log.push(evidenceError); }
    for (const line of result.log) console.log(line);
    const hasErrors = result.failed || result.materialErrors || result.profileErrors || result.markError || result.assemblyPlacement.error || evidenceError || display.errors.length || result.notesVerified < result.notesRequested;
    const lines = [hasErrors ? 'ИМПОРТ С ОШИБКАМИ — см. диагностику ниже.' : 'Импорт выполнен. Заметки показаны ниже.',
      'Версия: ' + IMPORT_VERSION, 'Экспорт: ' + project.filename,
      'Выбор файла: ' + (project.automatic ? 'автоматически — последний в Загрузках' : 'вручную — в Загрузках экспорт не найден'),
      'Загружено модулей: ' + result.loaded + '/' + prepared.entries.length + '; ошибок загрузки: ' + result.failed,
      result.assemblyPlacement.applied ? 'Левый габарит всей сборки: X=' + result.assemblyPlacement.afterX.toFixed(3) + ' мм; минимальный Z=' + result.assemblyPlacement.afterZ.toFixed(3) + ' мм.' :
        'Привязка сборки по X/Z НЕ ВЫПОЛНЕНА: ' + (result.assemblyPlacement.error || result.assemblyPlacement.reason),
      'Профили после Commit: ' + result.profileChecks.filter(c=>c.verified).length + '/' + result.profileChecks.length + '; ошибок: ' + result.profileErrors,
      'Ошибок назначения материала: ' + result.materialErrors,
      'Материалы прочитаны после Commit: ' + result.materialChecks.filter(c => c.verified).length + '/' + result.materialChecks.length + ' панелей.',
      'Заметки через GetObjectNotes после Commit: ' + result.notesVerified + '/' + result.notesRequested,
      'Общая заметка: ' + (result.modelNotesVerified ? 'ПРОЧИТАНА В ПАМЯТИ' : brief ? 'НЕ ПОДТВЕРЖДЕНА' : 'НЕТ В JSON'),
      'Сохранение и повторное открытие .b3d: НЕ ПРОВЕРЕНО.',
      'Просмотр заметок. Для редактирования: «Изделие → Заметки». Сохраните модель как .b3d.',
      notesFilename ? 'Текстовая копия: ' + notesFilename : 'В JSON нет производственных заметок.',
      logFilename ? 'Диагностика: ' + logFilename : 'Диагностика файлами НЕ ПОДТВЕРЖДЕНА.'];
    lines.push(...result.log.filter(line => /ОШИБКА|ВНИМАНИЕ/.test(line)));
    if (hasErrors) UI.dialogs.ErrorBox('Martin Forest\n\n' + lines.join('\n'));
    showNotesWindow(lines, display.lines);
  } catch (e) {
    console.log(e && e.stack ? e.stack : String(e));
    UI.dialogs.ErrorBox('Martin Forest ' + IMPORTER_RELEASE + '\n\n' + (e.message || String(e)) +
      '\n' + (notesFilename ? 'Текстовая копия задания: ' + notesFilename :
        'Текстовая копия задания НЕ СОЗДАНА. Исходный JSON не изменён.') +
      '\nСохранность заметок в B3D НЕ ПОДТВЕРЖДЕНА.');
  }
})();
