"""
House plan + material estimate for our G+1 (stilt + first floor) in Vivekananda Colony, Warangal.

Source: architect drawing "OMPRAKASH LAST EDIT 2.12.2026.pdf" (Arcade Infracon), read on 2026-12-07.
Change: the drawing shows rooms on the ground floor; we build the ground floor as STILT (parking).
First floor as drawn: one 2BHK for us (east/back) + one 1BHK for rent (west/road side).

One source of truth. Writes:
  apps/web/lib/house/estimate.json   (read by the app: /app/plan, /app/estimate, /app/quotes/request)
  apps/web/lib/house/house-estimate.xlsx   (rates are editable; amounts are Excel formulas)

Run: python3 scripts/house_estimate.py   (needs openpyxl)
Quantities are thumb-rule estimates for budgeting and asking quotes, NOT a structural BOQ.
"""
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "apps/web/lib/house"


def ft(s: str) -> float:
    """\"13'8\\\"\" / \"16'4.5\\\"\" / \"14'\" → decimal feet."""
    m = re.fullmatch(r"\s*(\d+(?:\.\d+)?)'\s*(?:(\d+(?:\.\d+)?)\")?\s*", s)
    if not m:
        raise ValueError(s)
    return float(m.group(1)) + float(m.group(2) or 0) / 12


# ---------------------------------------------------------------- plan
META = {
    "title": "G+1 house, Vivekananda Colony, Warangal",
    "drawing": "Arcade Infracon, last edit 2 Dec 2026",
    "facing": "West (road on the west side)",
    "compass": "Drawing's north arrow points left: top of sheet = East, right = South, bottom (road) = West, left = North.",
    "plot": {"size": "40' × 55'", "sft": 2200, "syds": 244.44},
    "plinth_sft": 1331.5,
    "slab": {"size": "38'9\" × 54'", "sft": 2092.5},
    "built_up": {"stilt": 2092.5, "first": 2092.5, "headroom": 136.5, "total": 4321.5},
    "setbacks": "Column to plot boundary 5'5.5\"; balcony projection 4'5.5\" (excl. parapet); parapet 4.5\"; compound wall 5\"; gap compound↔slab 2.5\"",
}

# Each room: floor, unit, name, width, depth (as on drawing), direction, doors, windows, note
ROOMS = [
    # stilt / ground
    ("Stilt (ground)", "Common", "Car parking (2 cars)", "38'9\"", "40'", "North & centre", "Open (no door)", "Open", "Keep clear height ~8' under beams for SUVs. Parking tiles / paver floor."),
    ("Stilt (ground)", "Common", "Staircase", "13'8\"", "7'", "South-East", "Open at stilt", "1 ventilator per landing (East)", "Dog-legged stair to first floor and terrace."),
    ("Stilt (ground)", "Common", "Sump (underground)", "6'7\"", "7'", "North-East", "Manhole", "—", "≈10,000 L RCC sump. NE corner is right as per vastu."),
    ("Stilt (ground)", "Common", "Bore point", "—", "—", "North-East corner", "—", "—", ""),
    ("Stilt (ground)", "Common", "Septic tank", "5'", "8'", "North-West", "Manhole", "—", "Two-chamber septic + soak pit."),
    ("Stilt (ground)", "Common", "Main gate (folding)", "13'8\"", "—", "West (road)", "MS folding gate", "—", ""),
    # 2BHK (ours)
    ("First floor", "2BHK (ours)", "Living", "13'8\"", "16'4.5\"", "North", "Main door from stair landing", "2 × 5'×4' (North)", "TV unit on west wall."),
    ("First floor", "2BHK (ours)", "Dining", "14'", "8'", "Centre", "Open to living & kitchen", "Light from balcony side", "Crockery unit + bar counter both sides."),
    ("First floor", "2BHK (ours)", "Kitchen", "9'7.5\"", "8'6\"", "South-East", "Open to dining", "1 × 3'×3' (over sink, South)", "Platform with sink + 3-burner hob. SE kitchen as per vastu."),
    ("First floor", "2BHK (ours)", "Utility", "4'4.5\"", "6'4\"", "South-East corner", "1 × 2'6\"×7'", "1 grill opening 3'×3' (South)", "Washing machine point."),
    ("First floor", "2BHK (ours)", "Pooja", "4'", "3'", "East", "1 × 2'6\"×6' (teak)", "—", ""),
    ("First floor", "2BHK (ours)", "Balcony / breakfast", "6'6\"", "25'", "East (back)", "1 sliding 8'×7'", "Open with parapet", "Round breakfast table shown."),
    ("First floor", "2BHK (ours)", "Bedroom 1 (master)", "11'3.5\"", "11'6\"", "North (middle)", "1 × 3'×7'", "1 × 4'×4' (North)", "Wardrobe on east wall."),
    ("First floor", "2BHK (ours)", "Bath 1 (attached)", "4'", "7'", "North (middle)", "1 × 2'6\"×7'", "1 ventilator 2'×1'6\" (North)", ""),
    ("First floor", "2BHK (ours)", "Bedroom 2 (master)", "16'7.5\"", "11'6\"", "South (middle)", "1 × 3'×7'", "1 × 4'×4' (South)", "Wardrobes on south wall."),
    ("First floor", "2BHK (ours)", "Bath 2 (attached)", "4'", "6'9\"", "South", "1 × 2'6\"×7'", "1 ventilator 2'×1'6\" (South)", ""),
    ("First floor", "2BHK (ours)", "Common bath", "4'", "5'1\"", "South", "1 × 2'6\"×7'", "1 ventilator 2'×1'6\" (South)", ""),
    ("First floor", "2BHK (ours)", "Passages", "—", "—", "Centre", "—", "—", "≈110 sft by estimate (not dimensioned on drawing)."),
    # 1BHK (rent)
    ("First floor", "1BHK (rent)", "Living", "13'8\"", "10'4.5\"", "North-West", "Main door (entry to confirm)", "1 × 5'×4' (North)", ""),
    ("First floor", "1BHK (rent)", "Balcony", "6'", "14'", "West (road front)", "1 sliding 6'×7'", "Open with parapet", ""),
    ("First floor", "1BHK (rent)", "Kitchen", "14'", "5'6\"", "Centre-South", "Open to living", "1 × 3'×3' (South)", "Straight platform."),
    ("First floor", "1BHK (rent)", "Utility", "4'", "6'", "South", "1 × 2'6\"×7'", "1 grill opening 3'×3' (South)", ""),
    ("First floor", "1BHK (rent)", "Bedroom", "11'3\"", "9'", "South-West", "1 × 3'×7'", "1 × 4'×4' (West) + 1 × 3'×4' (South)", "Wardrobe on south wall."),
    ("First floor", "1BHK (rent)", "Bath (not on drawing)", "4'", "7'", "To confirm", "1 × 2'6\"×7'", "1 ventilator 2'×1'6\"", "ASK ARCHITECT: the drawing shows no bathroom for the 1BHK. Estimate assumes one 4'×7'."),
    ("First floor", "1BHK (rent)", "Passage", "—", "—", "Centre", "—", "—", "≈40 sft by estimate."),
    # terrace
    ("Terrace", "Common", "Headroom (stair cabin)", "—", "—", "South-East", "1 × 3'×7' steel door", "1 ventilator", "136.5 sft as per drawing. Overhead tanks on top."),
]

EXTRA_AREA = {("2BHK (ours)", "Passages"): 110, ("1BHK (rent)", "Passage"): 40, ("Common", "Headroom (stair cabin)"): 136.5}

rooms = []
for floor, unit, name, w, d, direction, doors, windows, note in ROOMS:
    area = None
    if w != "—" and d != "—":
        area = round(ft(w) * ft(d), 1)
    area = EXTRA_AREA.get((unit, name), area)
    rooms.append({"floor": floor, "unit": unit, "room": name, "width": w, "depth": d, "area": area,
                  "direction": direction, "doors": doors, "windows": windows, "note": note})

# Doors & windows schedule: id, type, where, size (w, h in feet), count, facing, suggested material
OPENINGS = [
    ("D1", "Door", "2BHK main door", 3.5, 7, 1, "East (stair landing)", "Teak (Ghana/Burma) door + teak frame"),
    ("D2", "Door", "2BHK bedrooms", 3, 7, 2, "Inside", "Flush door + sal/teak frame, laminate"),
    ("D3", "Door", "2BHK bathrooms", 2.5, 7, 3, "Inside", "WPC door + WPC frame (waterproof)"),
    ("D4", "Door", "Pooja", 2.5, 6, 1, "East", "Teak, carved / with bells"),
    ("D5", "Door", "Utility doors (both units)", 2.5, 7, 2, "South", "UPVC / aluminium with glass"),
    ("D6", "Door", "2BHK balcony sliding", 8, 7, 1, "East", "UPVC 2-track sliding + mesh"),
    ("D7", "Door", "1BHK main door", 3.5, 7, 1, "To confirm", "Steel door (Tata Pravesh) or hardwood"),
    ("D8", "Door", "1BHK bedroom", 3, 7, 1, "Inside", "Flush door + frame"),
    ("D9", "Door", "1BHK bathroom", 2.5, 7, 1, "Inside", "WPC door + frame"),
    ("D10", "Door", "1BHK balcony sliding", 6, 7, 1, "West", "UPVC 2-track sliding + mesh"),
    ("D11", "Door", "Terrace (headroom)", 3, 7, 1, "South-East", "Steel door"),
    ("W1", "Window", "2BHK living", 5, 4, 2, "North", "UPVC 3-track (glass + mesh) + MS grill"),
    ("W2", "Window", "2BHK bedroom 1", 4, 4, 1, "North", "UPVC 3-track + MS grill"),
    ("W3", "Window", "2BHK bedroom 2", 4, 4, 1, "South", "UPVC 3-track + MS grill"),
    ("W4", "Window", "2BHK kitchen (over sink)", 3, 3, 1, "South", "UPVC 2-track + MS grill"),
    ("W5", "Window", "1BHK living", 5, 4, 1, "North", "UPVC 3-track + MS grill"),
    ("W6", "Window", "1BHK bedroom", 4, 4, 1, "West", "UPVC 3-track + MS grill"),
    ("W7", "Window", "1BHK bedroom side", 3, 4, 1, "South", "UPVC 2-track + MS grill"),
    ("W8", "Window", "1BHK kitchen", 3, 3, 1, "South", "UPVC 2-track + MS grill"),
    ("V1", "Ventilator", "Bathrooms", 2, 1.5, 4, "N ×1, S ×2, 1BHK ×1", "UPVC louvered / with exhaust cut-out"),
    ("V2", "Ventilator", "Staircase landings + headroom", 3, 2, 3, "East", "UPVC fixed / louvered"),
    ("G1", "Grill opening", "Utilities (both units)", 3, 3, 2, "South", "MS grill, no shutter"),
]
def fmt_ft(x: float) -> str:
    feet = int(x)
    inch = round((x - feet) * 12)
    return f"{feet}'" + (f"{inch}\"" if inch else "")


openings = [{"id": i, "type": t, "where": w, "width": a, "height": b, "count": n, "size": f"{fmt_ft(a)} × {fmt_ft(b)}",
             "sft": round(a * b * n, 1), "facing": f, "material": m} for i, t, w, a, b, n, f, m in OPENINGS]

# ---------------------------------------------------------------- quantities
A_STILT, A_FIRST, A_HEAD = 2092.5, 2092.5, 136.5
area = {r["unit"] + "|" + r["room"]: r["area"] or 0 for r in rooms}
first_rooms = [r for r in rooms if r["floor"] == "First floor" and r["area"]]
wet = lambda r: "Bath" in r["room"] or "bath" in r["room"]
outdoor = lambda r: r["room"].startswith(("Balcony", "Utility"))
dry_floor = sum(r["area"] for r in first_rooms if not wet(r) and not outdoor(r)) + A_HEAD
bath_floor = sum(r["area"] for r in first_rooms if wet(r))
outdoor_floor = sum(r["area"] for r in first_rooms if outdoor(r))
baths = [r for r in first_rooms if wet(r)]
bath_wall = sum(2 * (ft(r["width"]) + ft(r["depth"])) * 7 - 2.5 * 7 for r in baths)  # 7' high dado, minus door
window_sft = sum(o["sft"] for o in openings if o["type"] == "Window")
sliding_sft = sum(o["sft"] for o in openings if o["id"] in ("D6", "D10"))

cement = round(A_STILT * 0.28 + A_FIRST * 0.45 + A_HEAD * 0.45 + 125)  # +site works (compound wall, sump, septic)
cement_opc = round(cement * 0.55)
steel = round((A_STILT * 4.0 + A_FIRST * 3.2 + A_HEAD * 3.0 + 400) / 100) * 100
sand = round((A_STILT * 1.2 + A_FIRST * 2.0 + A_HEAD * 2.0 + 400) / 100) * 100
sand_concrete = round(sand * 0.48 / 100) * 100
jelly20 = round((A_STILT * 1.1 + A_FIRST * 0.75 + A_HEAD * 0.75) / 50) * 50
bricks_floor = A_FIRST * 8
bricks_parapet = 185.5 * 3.5 * 5.5
bricks_head = 47 * 9 * 11
bricks_compound = 176 * 5 * 5.5
bricks_stair = 2000
bricks = math.ceil((bricks_floor + bricks_parapet + bricks_head + bricks_compound + bricks_stair) * 1.05 / 500) * 500
tons = lambda cft: round(cft / 22)

# Materials: id, category, item, spec, qty, unit, rate (₹, Warangal, Dec 2026, approx), brands, note, in_total
M = [
    # Structure
    ("C1", "Cement", "Cement OPC 53 grade (RCC: footings, columns, beams, slabs)", "50 kg bags, fresh (< 30 days)", cement_opc, "bags", 370, "UltraTech, Ramco, Dalmia, Maha, Bharathi, ACC", "≈55% of all cement", True),
    ("C2", "Cement", "Cement PPC (brickwork, plastering, flooring bed)", "50 kg bags", cement - cement_opc, "bags", 345, "UltraTech, Ramco, Dalmia, Maha, Bharathi, Penna", f"Total cement ≈ {cement} bags", True),
    ("S1", "Steel", "TMT Fe 500D – 8 mm (stirrups, slab distribution)", "IS 1786, Fe 500D", round(steel * 0.20), "kg", 64, "Tata Tiscon, JSW Neosteel, Vizag Steel, Jindal Panther", "Split by diameter is typical; structural drawing decides", True),
    ("S2", "Steel", "TMT Fe 500D – 10 mm (slab main bars)", "IS 1786, Fe 500D", round(steel * 0.25), "kg", 63, "Tata Tiscon, JSW Neosteel, Vizag Steel, Jindal Panther", "", True),
    ("S3", "Steel", "TMT Fe 500D – 12 mm (beams, footings)", "IS 1786, Fe 500D", round(steel * 0.25), "kg", 62, "Tata Tiscon, JSW Neosteel, Vizag Steel, Jindal Panther", "", True),
    ("S4", "Steel", "TMT Fe 500D – 16 mm (columns, beams)", "IS 1786, Fe 500D", round(steel * 0.20), "kg", 62, "Tata Tiscon, JSW Neosteel, Vizag Steel, Jindal Panther", "", True),
    ("S5", "Steel", "TMT Fe 500D – 20 mm (stilt columns)", "IS 1786, Fe 500D", round(steel * 0.10), "kg", 62, "Tata Tiscon, JSW Neosteel, Vizag Steel, Jindal Panther", f"Total steel ≈ {steel/1000:.1f} t", True),
    ("S6", "Steel", "Binding wire", "18 gauge, annealed", round(steel * 0.01), "kg", 85, "Any reputed", "", True),
    # Sand & aggregate
    ("A1", "Sand & stones", "M-sand (concrete)", "Zone II, washed", sand_concrete, "cft", 55, "Local crusher (VSI)", f"≈ {tons(sand_concrete)} tons", True),
    ("A2", "Sand & stones", "P-sand / river sand (plastering, brickwork)", "Fine, sieved", sand - sand_concrete, "cft", 70, "TGMDC sand / local", f"≈ {tons(sand - sand_concrete)} tons", True),
    ("A3", "Sand & stones", "Aggregate (jelly) 40 mm", "PCC under footings & floors", 450, "cft", 40, "Local crusher", "", True),
    ("A4", "Sand & stones", "Aggregate (jelly) 20 mm", "RCC concrete", jelly20, "cft", 45, "Local crusher", "", True),
    ("A5", "Sand & stones", "Aggregate (jelly) 12 mm", "Screed / topping / parking bed", 300, "cft", 50, "Local crusher", "", True),
    ("A6", "Sand & stones", "Moram (gravel soil) filling", "Stilt floor filling ≈1.5 ft, rammed", 3200, "cft", 18, "Local", "≈ 7–8 lorries", True),
    # Masonry
    ("B1", "Masonry", "Red bricks 9\"×4\"×3\"", "Table-moulded, well burnt", bricks, "nos", 8.5, "Local kiln", "First-floor walls, parapet, headroom, compound wall, stair walls; +5% wastage", True),
    ("B2", "Masonry", "Option: solid concrete blocks 6\"/4\"", "Instead of bricks", 0, "nos", 42, "Local block plant", "Option only, not in total", False),
    # Protection
    ("P1", "Waterproofing", "Anti-termite treatment", "Before PCC, under stilt floor", A_STILT, "sft", 10, "Dursban / Bayer (Premise)", "", True),
    ("P2", "Waterproofing", "Integral waterproofing admixture", "In slab & plaster concrete", 60, "litres", 220, "Dr Fixit LW+, Fosroc, Sika", "", True),
    ("P3", "Waterproofing", "Bathroom & balcony waterproof coating", "2 coats + mesh at joints", round(bath_floor + outdoor_floor + 150), "sft", 40, "Dr Fixit, Fosroc, Sika", "", True),
    ("P4", "Waterproofing", "Terrace waterproofing / cool-roof coat", "Over weathering course", A_FIRST + A_HEAD, "sft", 45, "Dr Fixit Roofseal, Asian Paints Damp Proof", "", True),
    # Floors & tiles
    ("T1", "Flooring & tiles", "Vitrified tiles 2'×4' (rooms, living, dining)", "GVT/PGVT, glossy or matt", round(dry_floor * 1.08), "sft", 85, "Kajaria, Somany, Johnson, Varmora, Simpolo", "Flooring not decided; +8% wastage", True),
    ("T2", "Flooring & tiles", "Option: Indian marble (rooms)", "Katni / Makrana white", round(dry_floor * 1.10), "sft", 180, "—", "Option only. Polishing extra ≈₹25/sft", False),
    ("T3", "Flooring & tiles", "Option: Italian marble (living, dining)", "Botticino / Statuario", round((area["2BHK (ours)|Living"] + area["2BHK (ours)|Dining"]) * 1.12), "sft", 500, "—", "Option only", False),
    ("T4", "Flooring & tiles", "Bathroom wall tiles (7' high)", "Ceramic / digital 1'×2'", round(bath_wall * 1.08), "sft", 60, "Kajaria, Somany, Johnson, Orientbell", "", True),
    ("T5", "Flooring & tiles", "Anti-skid floor tiles (baths, utilities, balconies)", "Matt, R11", round((bath_floor + outdoor_floor) * 1.08), "sft", 55, "Kajaria, Somany, Johnson", "", True),
    ("T6", "Flooring & tiles", "Kitchen dado tiles (2' above platform)", "Ceramic / glossy", 80, "sft", 60, "Kajaria, Somany", "", True),
    ("T7", "Flooring & tiles", "Stilt parking floor", "Heavy-duty parking tiles or 80 mm paver blocks", 1850, "sft", 48, "Kajaria Parking, local paver", "", True),
    ("T8", "Flooring & tiles", "Granite – stair steps & landings", "18 mm, flamed/polished", 270, "sft", 170, "Local (Warangal / Khammam black, tan brown)", "≈36 steps × 4' + landings", True),
    ("T9", "Flooring & tiles", "Granite – kitchen platforms (both units)", "Black galaxy / jet black, 2' wide", 80, "sft", 220, "Local", "2BHK ≈22 rft, 1BHK ≈14 rft", True),
    ("T10", "Flooring & tiles", "Tile adhesive & grout", "C1/C2 adhesive, epoxy grout in baths", 120, "bags", 380, "Laticrete, MYK, Roff, Kerakoll", "", True),
    # Doors & windows
    ("D1", "Doors", "Main door – 2BHK (3'6\"×7')", "Teak door + teak frame", 1, "nos", 75000, "Ghana / Burma teak, local carpenter", "", True),
    ("D2", "Doors", "Main door – 1BHK (3'6\"×7')", "Steel door or hardwood", 1, "nos", 28000, "Tata Pravesh, Godrej, hardwood", "", True),
    ("D3", "Doors", "Bedroom doors (3'×7')", "Flush door + sal/teak frame, laminate", 3, "nos", 15000, "Greenply, Century, Kitply", "", True),
    ("D4", "Doors", "Bathroom doors (2'6\"×7')", "WPC door + WPC frame", 4, "nos", 9500, "Greenply WPC, Duroplast, Royal WPC", "", True),
    ("D5", "Doors", "Pooja door (2'6\"×6')", "Teak, carved", 1, "nos", 30000, "Local carpenter", "", True),
    ("D6", "Doors", "Utility doors (2'6\"×7')", "UPVC / aluminium with glass", 2, "nos", 12000, "Fenesta, Encraft, Aparna Venster", "", True),
    ("D7", "Doors", "Balcony sliding doors (8'×7' + 6'×7')", "UPVC 2-track + mesh", sliding_sft, "sft", 700, "Fenesta, Encraft, Aparna Venster, Deceuninck", "", True),
    ("D8", "Doors", "Terrace door (3'×7')", "Steel", 1, "nos", 22000, "Tata Pravesh, Godrej", "", True),
    ("D9", "Doors", "Door hardware (hinges, locks, handles, stoppers)", "SS 304", 1, "lot", 45000, "Godrej, Dorset, Hettich, Ozone", "", True),
    ("W1", "Windows", "UPVC windows (all W1–W8)", "3-track with mesh, 5 mm glass", window_sft, "sft", 600, "Fenesta, Encraft, Aparna Venster, Deceuninck", "Aluminium (Jindal/Hindalco) is ≈20% cheaper", True),
    ("W2", "Windows", "Ventilators (baths, stair)", "UPVC louvered", 7, "nos", 3000, "Same as windows", "", True),
    ("W3", "Windows", "MS safety grills (windows + utility openings)", "12 mm square bar, painted", round(window_sft + 18), "sft", 160, "Local fabricator", "", True),
    # Electrical
    ("E1", "Electrical", "Wire 1.5 sq mm (lights, fans)", "FR-LSH, 90 m coil", 12, "coils", 1900, "Finolex, Havells, Polycab, RR Kabel", "≈125 points total (2BHK ≈70, 1BHK ≈35, common ≈20)", True),
    ("E2", "Electrical", "Wire 2.5 sq mm (5A sockets)", "FR-LSH, 90 m coil", 8, "coils", 2900, "Finolex, Havells, Polycab, RR Kabel", "", True),
    ("E3", "Electrical", "Wire 4 sq mm (AC, geyser, 15A)", "FR-LSH, 90 m coil", 6, "coils", 4500, "Finolex, Havells, Polycab, RR Kabel", "", True),
    ("E4", "Electrical", "Wire 6 sq mm (meter to DB, motor)", "FR-LSH, 90 m coil", 2, "coils", 6600, "Finolex, Havells, Polycab", "", True),
    ("E5", "Electrical", "PVC conduit pipes 20/25 mm (concealed)", "Heavy gauge, 3 m lengths", 320, "lengths", 90, "Precision, Finolex, Diplast, AKG", "", True),
    ("E6", "Electrical", "Switch boards (modular plates + boxes)", "1–18 module, white", 41, "nos", 420, "Legrand Myrius, Anchor Roma, Schneider Livia, GM", "2BHK 24, 1BHK 11, common 6", True),
    ("E7", "Electrical", "Switches & sockets (modules)", "6A/16A switches, 6A/16A sockets", 220, "nos", 140, "Legrand Myrius, Anchor Roma, Schneider Livia, GM", "", True),
    ("E8", "Electrical", "Distribution boards (DB)", "8-way SPN × 2 flats + 4-way common", 3, "nos", 4500, "Legrand, Schneider, Havells, L&T", "Separate meters: ours, rent, common", True),
    ("E9", "Electrical", "MCBs + RCCB", "MCB 6–32A; RCCB 40A 30mA × 2", 32, "nos", 350, "Legrand, Schneider, Havells, L&T", "", True),
    ("E10", "Electrical", "Earthing pits", "Copper-bonded / GI with chemical", 2, "nos", 8000, "Local", "", True),
    ("E11", "Electrical", "Ceiling fans", "BLDC 1200 mm", 9, "nos", 3800, "Atomberg, Havells, Crompton, Orient", "", True),
    ("E12", "Electrical", "LED lights (panels, battens, outdoor)", "9–18 W", 45, "nos", 450, "Philips, Wipro, Syska, Havells", "", True),
    ("E13", "Electrical", "Exhaust fans (baths, kitchens)", "6\"/9\"", 6, "nos", 1800, "Havells, Crompton, Usha", "", True),
    # Plumbing
    ("L1", "Plumbing", "CPVC pipe ½\" (hot & cold inside)", "SDR 11", 120, "m", 110, "Astral, Ashirvad, Supreme, Finolex", "", True),
    ("L2", "Plumbing", "CPVC pipe ¾\"", "SDR 11", 40, "m", 170, "Astral, Ashirvad, Supreme, Finolex", "", True),
    ("L3", "Plumbing", "CPVC pipe 1\" (tank lines)", "SDR 11", 20, "m", 260, "Astral, Ashirvad, Supreme, Finolex", "", True),
    ("L4", "Plumbing", "CPVC fittings, valves, solvent", "Elbows, tees, ball valves", 1, "lot", 25000, "Same brand as pipe", "", True),
    ("L5", "Plumbing", "UPVC pipe 1¼\" (sump → overhead tank)", "Sch 40", 50, "m", 180, "Astral, Supreme, Finolex", "", True),
    ("L6", "Plumbing", "SWR drainage pipe 110 mm", "Type B, 6 m", 40, "m", 380, "Supreme, Finolex, Prince, Ashirvad", "", True),
    ("L7", "Plumbing", "SWR pipe 75 mm (wash, kitchen, rain-water)", "Type B", 40, "m", 260, "Supreme, Finolex, Prince, Ashirvad", "", True),
    ("L8", "Plumbing", "SWR fittings, floor traps, gully traps", "", 1, "lot", 18000, "Same brand as pipe", "", True),
    ("L9", "Plumbing", "Overhead tanks (2000 L ours + 1000 L rent)", "Triple layer", 2, "nos", 12500, "Sintex, Penguin, Plasto", "", True),
    ("L10", "Plumbing", "Sump motor", "1 HP monoblock", 1, "nos", 14000, "Kirloskar, CRI, Crompton", "", True),
    ("L11", "Plumbing", "Borewell submersible pump", "1.5 HP, 15 stage", 1, "nos", 35000, "Texmo, CRI, Kirloskar", "Bore drilling not included", True),
    ("L12", "Plumbing", "Western toilets (EWC)", "Wall-hung or floor, with seat cover", 4, "nos", 9000, "Hindware, Parryware, Cera, Jaquar", "", True),
    ("L13", "Plumbing", "Wash basins", "Table-top / wall-hung", 5, "nos", 3500, "Hindware, Parryware, Cera, Jaquar", "4 baths + dining", True),
    ("L14", "Plumbing", "Bathroom CP fittings set (per bath)", "Diverter, shower, taps, health faucet", 4, "sets", 12000, "Jaquar, Hindware, Cera, Parryware", "", True),
    ("L15", "Plumbing", "Kitchen sinks + taps", "SS single bowl with drainboard", 2, "sets", 10000, "Nirali, Futura, Carysil", "", True),
    ("L16", "Plumbing", "Geysers", "15 L storage", 3, "nos", 9000, "Racold, AO Smith, Havells", "", True),
    # Finishes
    ("F1", "Painting", "Interior: putty + primer + 2 coats emulsion", "Walls & ceilings, first floor + stair", 7600, "sft", 14, "Asian Paints (Apcolite/Royale), Berger, Nerolac", "Material only", True),
    ("F2", "Painting", "Exterior: primer + 2 coats exterior emulsion", "Walls, parapet, stilt columns & ceiling", 6300, "sft", 16, "Asian Paints Apex/Ultima, Berger WeatherCoat", "Material only", True),
    ("F3", "Painting", "Enamel for grills, gate, railings", "", 1, "lot", 15000, "Asian Paints, Berger", "", True),
    ("R1", "Railings & gate", "Staircase railing", "MS or SS 304", 70, "rft", 650, "Local fabricator", "SS ≈₹1,400/rft", True),
    ("R2", "Railings & gate", "Main gate 13'8\" folding", "MS, ≈6' high", 82, "sft", 450, "Local fabricator", "", True),
]

materials = [{"id": i, "category": c, "item": it, "spec": sp, "qty": q, "unit": u, "rate": r, "amount": round(q * r),
              "brands": b, "note": n, "in_total": t} for i, c, it, sp, q, u, r, b, n, t in M]
material_total = sum(m["amount"] for m in materials if m["in_total"])

ASSUMPTIONS = [
    "Ground floor is stilt (parking + stair + sump/septic). The approval drawing still shows rooms on the ground floor: get the approval drawing changed to stilt.",
    "First floor exactly as drawn: 2BHK (east/back) for us, 1BHK (west/road side) for rent. Slab area 2,092.5 sft per floor + 136.5 sft headroom = 4,321.5 sft.",
    "Quantities use thumb rules for RCC framed G+1 in Telangana (stilt floors use less cement & sand, more steel). Expect ±10–15%. The structural engineer's BOQ is final.",
    "Rates are approximate Warangal material prices for Dec 2026, delivered. Check before buying. Labour is NOT included (labour contract is separate).",
    "Door/window sizes are standard sizes for these rooms; the drawing does not dimension them. Directions use the drawing's north arrow (road = West).",
    "Marble is not decided: vitrified tiles are in the total, marble lines are shown as options.",
]
QUESTIONS = [
    "1BHK has no bathroom on the drawing. Where does it go?",
    "Separate entrance for the 1BHK tenant: from the same stair landing, or a separate stair?",
    "Stilt clear height and column positions so 2 cars can park and open doors.",
    "Separate electricity meters (ours, rent, common) and separate overhead tanks?",
    "Is the headroom (136.5 sft) only for the stair, or also a store room?",
]

data = {"meta": META, "rooms": rooms, "openings": openings, "materials": materials,
        "totals": {"material": material_total, "per_sft": round(material_total / META["built_up"]["total"]),
                   "cement_bags": cement, "steel_kg": steel, "sand_cft": sand, "bricks": bricks,
                   "doors": sum(o["count"] for o in openings if o["type"] == "Door"),
                   "windows": sum(o["count"] for o in openings if o["type"] == "Window"),
                   "ventilators": sum(o["count"] for o in openings if o["type"] in ("Ventilator", "Grill opening"))},
        "assumptions": ASSUMPTIONS, "questions": QUESTIONS}

OUT.mkdir(parents=True, exist_ok=True)
(OUT / "estimate.json").write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n")

# ---------------------------------------------------------------- Excel
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

INK, BLUE, HIVIS, SOFT = "14213D", "1F3A93", "FFC21A", "E6ECFA"
thin = Side(style="thin", color="DCE1EA")
box = Border(left=thin, right=thin, top=thin, bottom=thin)
head_font = Font(bold=True, color="FFFFFF")
head_fill = PatternFill("solid", fgColor=BLUE)
cat_fill = PatternFill("solid", fgColor=SOFT)
input_fill = PatternFill("solid", fgColor="FFF6D6")
INR = '"₹"#,##,##0'

wb = Workbook()


def sheet(title, headers, widths, first=False):
    ws = wb.active if first else wb.create_sheet()
    ws.title = title
    ws.append(headers)
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
        c = ws.cell(row=1, column=i)
        c.font, c.fill, c.alignment, c.border = head_font, head_fill, Alignment(wrap_text=True, vertical="center"), box
    ws.freeze_panes = "A2"
    ws.page_setup.orientation = "landscape"
    ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.print_title_rows = "1:1"
    return ws


def tidy(ws, start=2):
    for row in ws.iter_rows(min_row=start):
        for c in row:
            c.border = box
            c.alignment = Alignment(wrap_text=True, vertical="top")


# Summary
ws = sheet("Summary", ["Item", "Value"], [34, 90], first=True)
rows = [("House", META["title"]), ("Drawing", META["drawing"]), ("Facing", META["facing"]), ("Compass", META["compass"]),
        ("Plot", f"{META['plot']['size']} = {META['plot']['sft']} sft ({META['plot']['syds']} sq yd)"),
        ("Slab area per floor", f"{META['slab']['size']} = {META['slab']['sft']} sft"),
        ("Ground floor", "STILT: 2-car parking, stair, sump (NE), bore (NE), septic (NW), gate (W)"),
        ("First floor", "2BHK for us (east/back) + 1BHK for rent (west/road side)"),
        ("Total built-up", f"{META['built_up']['total']} sft (stilt {A_STILT} + first {A_FIRST} + headroom {A_HEAD})"),
        ("Setbacks", META["setbacks"]),
        ("Doors / windows / ventilators", f"{data['totals']['doors']} doors, {data['totals']['windows']} windows, {data['totals']['ventilators']} ventilators & grill openings"),
        ("Cement", f"≈ {cement} bags"), ("Steel", f"≈ {steel/1000:.1f} tons"), ("Sand", f"≈ {sand} cft (≈ {tons(sand)} tons)"), ("Red bricks", f"≈ {bricks:,}")]
for r in rows:
    ws.append(r)
ws.append(("Material cost (approx)", None))
ws.cell(row=ws.max_row, column=2, value="='Materials'!H" + str(len(materials) + 3)).number_format = INR
ws.append(("Material cost per sft", None))
ws.cell(row=ws.max_row, column=2, value=f"=B{ws.max_row - 1}/{META['built_up']['total']}").number_format = INR
ws.append(())
ws.append(("Assumptions", ""))
ws.cell(row=ws.max_row, column=1).font = Font(bold=True)
for a in ASSUMPTIONS:
    ws.append(("", a))
ws.append(("Ask the architect", ""))
ws.cell(row=ws.max_row, column=1).font = Font(bold=True)
for q in QUESTIONS:
    ws.append(("", q))
tidy(ws)
for r in ws.iter_rows(min_row=2, max_col=1):
    r[0].font = Font(bold=True)

# Rooms
ws = sheet("Rooms", ["Floor", "Unit", "Room", "Width", "Depth", "Area (sft)", "Direction", "Doors", "Windows", "Notes"], [15, 13, 24, 9, 9, 10, 17, 26, 30, 44])
for r in rooms:
    ws.append([r["floor"], r["unit"], r["room"], r["width"], r["depth"], r["area"], r["direction"], r["doors"], r["windows"], r["note"]])
    ws.cell(row=ws.max_row, column=6).number_format = "#,##0.0"
n = ws.max_row
ws.append(["", "", "First floor rooms total", "", "", f'=SUMIF(A2:A{n},"First floor",F2:F{n})'])
ws.cell(row=ws.max_row, column=3).font = Font(bold=True)
tidy(ws)

# Doors & windows
ws = sheet("Doors & Windows", ["Mark", "Type", "Where", "Width (ft)", "Height (ft)", "Size", "Count", "Total sft", "Facing", "Suggested material"], [7, 13, 28, 10, 10, 12, 8, 10, 22, 40])
for o in openings:
    ws.append([o["id"], o["type"], o["where"], o["width"], o["height"], o["size"], o["count"], None, o["facing"], o["material"]])
    ws.cell(row=ws.max_row, column=8, value=f"=D{ws.max_row}*E{ws.max_row}*G{ws.max_row}").number_format = "#,##0.0"
n = ws.max_row
for label, t in (("Doors", "Door"), ("Windows", "Window")):
    ws.append(["", "", f"{label} total", "", "", "", f'=SUMIF(B2:B{n},"{t}",G2:G{n})', f'=SUMIF(B2:B{n},"{t}",H2:H{n})'])
tidy(ws)

# Materials (rates editable, amounts are formulas)
ws = sheet("Materials", ["ID", "Category", "Item", "Spec / size", "Qty", "Unit", "Rate (₹)", "Amount (₹)", "In total?", "Brand options", "Notes"], [6, 15, 40, 30, 10, 8, 10, 13, 9, 40, 34])
last = None
for m in materials:
    ws.append([m["id"], m["category"], m["item"], m["spec"], m["qty"], m["unit"], m["rate"], None, "Yes" if m["in_total"] else "Option", m["brands"], m["note"]])
    r = ws.max_row
    ws.cell(row=r, column=8, value=f"=E{r}*G{r}").number_format = INR
    ws.cell(row=r, column=7).number_format = '"₹"#,##,##0.##'
    ws.cell(row=r, column=7).fill = input_fill
    ws.cell(row=r, column=5).fill = input_fill
    if m["category"] != last:
        ws.cell(row=r, column=2).font = Font(bold=True)
        last = m["category"]
n = ws.max_row
ws.append([])
ws.append(["", "", "TOTAL (materials, excluding options)", "", "", "", "", f'=SUMIF(I2:I{n},"Yes",H2:H{n})'])
ws.cell(row=ws.max_row, column=8).number_format = INR
ws.cell(row=ws.max_row, column=3).font = ws.cell(row=ws.max_row, column=8).font = Font(bold=True, size=12)
tidy(ws)
ws.auto_filter.ref = f"A1:K{n}"

# Quote request (to take to builders)
ws = sheet("Quote request", ["ID", "Category", "Item", "Our spec / size", "Qty", "Unit", "Brand (builder)", "Rate ₹ (builder)", "Amount ₹", "Remarks"], [6, 15, 40, 32, 10, 8, 22, 14, 14, 28])
ws.insert_rows(1, 4)
ws["A1"] = "Quote request: " + META["title"]
ws["A1"].font = Font(bold=True, size=14, color=INK)
ws["A2"], ws["E2"] = "Builder / shop name:", "Phone:"
ws["A3"], ws["E3"] = "Date:", "Quote type: material + labour / material only"
for cell in ("A2", "E2", "A3", "E3"):
    ws[cell].font = Font(bold=True)
ws.freeze_panes = "A6"
ws.print_title_rows = "5:5"
for m in materials:
    ws.append([m["id"], m["category"], m["item"], m["spec"], m["qty"], m["unit"], "", "", None, ""])
    r = ws.max_row
    ws.cell(row=r, column=9, value=f'=IF(H{r}="","",E{r}*H{r})').number_format = INR
    for col in (7, 8, 10):
        ws.cell(row=r, column=col).fill = input_fill
n = ws.max_row
ws.append(["", "", "TOTAL", "", "", "", "", "", f"=SUM(I6:I{n})"])
ws.cell(row=ws.max_row, column=9).number_format = INR
ws.cell(row=ws.max_row, column=3).font = Font(bold=True)
tidy(ws, 6)

wb.save(OUT / "house-estimate.xlsx")
print(f"{len(rooms)} rooms, {len(openings)} door/window marks, {len(materials)} material lines")
print(f"cement {cement} bags, steel {steel} kg, sand {sand} cft, bricks {bricks}")
print(f"material total ₹{material_total:,} (₹{data['totals']['per_sft']}/sft)")
