UAE AVIATION DATA — SOURCING NOTES
Compiled September 2026 for Unit 19 (Business Intelligence) assignment use

These four files replace the earlier illustrative/synthetic datasets with figures
drawn from published news reporting of official airport-operator and statistics-
agency releases (Dubai Airports, Abu Dhabi Airports / SCAD, Sharjah Airport
Authority, RAK Airport, GCAA, GASTAT). Every row cites its source in-line.

FILES
-----
1. UAE_Airport_Annual_Passenger_Traffic.csv
   Total annual passenger traffic for DXB, AUH, SHJ and RKT, for the years a
   published figure could be located. Gaps (e.g. DXB 2015-2016, AUH 2013 and
   2015-2018, SHJ 2013-2018, RKT most years) are NOT filled in — these
   airports either did not report them in accessible sources or a full
   annual-report archive would be needed to retrieve them. Do not assume
   growth was linear between the known points.

2. GCC_Top_Airports_Ranking_2023.csv
   A ranking of 8 Middle East airports with verifiable 2023 totals. This is
   NOT a complete top-20 — reliable 2023 figures for Bahrain, Muscat, Cairo,
   Amman, Beirut, Tel Aviv, Dammam and others were not confirmed within the
   scope of this search. Note the methodology is mixed: DXB/DOH are almost
   entirely international traffic, while IST/JED/RUH totals include
   significant domestic and (for JED) Hajj/Umrah traffic — so this is a
   "total passenger traffic" ranking, not a strictly "international
   passengers" ranking like the original UK-based Annexe A.

3. DXB_Top_Destination_Countries.csv
   Real published top-country breakdowns for DXB, but ONLY for 2018, 2022
   and 2023 — the only years a full country breakdown was found in
   accessible reporting. Comparing these three years still supports
   trend analysis (e.g. India's consistent #1 position, Saudi Arabia and
   UK's post-pandemic recovery).

4. AUH_SHJ_Top_Routes_and_Markets.csv
   Real country-of-origin and top-route data for AUH (2021, 2022, 2023) and
   a partial route list for SHJ (Jul-Aug 2023 only — Sharjah does not appear
   to publish a full annual route-level breakdown in open sources). This is
   the closest available substitute for the original brief's UK CAA-style
   "Table 12" route-level dataset — UAE airport authorities do not publish
   route-level scheduled-vs-charter splits the way the UK CAA does, so that
   specific breakdown could not be reproduced with real data.

WHAT COULDN'T BE SOURCED
-------------------------
- DXB passenger traffic broken down by TERMINAL and NATIONALITY GROUP
  (the original "DXB_Terminal_Traffic_Statistics.csv" concept) is not
  publicly published by Dubai Airports in this form.
- A route-level scheduled/charter passenger split for AUH or SHJ (the
  original "AUH_SHJ_Route_Analysis.csv" concept) is not publicly published
  by GCAA, Abu Dhabi Airports or Sharjah Airport Authority.
- A full top-20 Middle East ranking with confirmed 2023 totals for every
  airport was not achieved within this research session.

RECOMMENDATION FOR THE ASSIGNMENT BRIEF
-----------------------------------------
If exact reproduction of the original UK-style Annexe A structure matters
more than using verified real data, the earlier synthetic files (clearly
labelled as illustrative) remain the better fit for the "route-level" and
"terminal-level" exercises. If real, citable data matters more, use these
four files and adjust the assignment guidance/Annexe A wording to match
what they actually contain (annual totals, top-country breakdowns, and
partial route data) rather than referencing terminal- or route-level splits
that don't exist in the public record for the UAE.
