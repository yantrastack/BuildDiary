/** English text is the key. Missing Telugu falls back to English, so screens never break. */
const TE: Record<string, string> = {
  "Home": "ఇల్లు", "Docs": "పత్రాలు", "Add": "జోడించు", "Money": "డబ్బు", "More": "మరిన్ని",
  "Daily": "రోజువారీ", "Daily updates": "రోజువారీ అప్‌డేట్‌లు", "Workers": "కూలీలు", "Attendance": "హాజరు",
  "Problems": "సమస్యలు", "Purchases": "కొనుగోళ్లు", "Quotes": "కొటేషన్లు", "Home loan": "గృహ రుణం",
  "Permissions": "అనుమతులు", "Bills": "బిల్లులు", "Inbox": "సమీక్ష", "AI helper": "AI సహాయకుడు", "Settings": "సెట్టింగ్‌లు",
  "Plans & drawings": "ప్లాన్లు & డ్రాయింగ్‌లు", "Designs": "డిజైన్లు", "Loan papers": "లోన్ పత్రాలు", "Site photos": "సైట్ ఫోటోలు", "Warranties": "వారంటీలు",
  "Today": "ఈ రోజు", "Needs you": "మీ దృష్టి కావాలి", "Workers on site": "సైట్‌లో కూలీలు", "See all": "అన్నీ చూడండి",
  "Built": "పూర్తి", "Now": "ఇప్పుడు", "Next": "తర్వాత", "Day": "రోజు",
  "Documents": "పత్రాలు", "Search documents": "పత్రాలు వెతకండి", "Recent": "ఇటీవలివి",
  "What are you adding?": "ఏమి జోడిస్తున్నారు?", "Bill or receipt": "బిల్లు లేదా రసీదు", "Permission paper": "అనుమతి పత్రం",
  "Plan or drawing": "ప్లాన్ లేదా డ్రాయింగ్", "Site photo": "సైట్ ఫోటో", "Other document": "ఇతర పత్రం", "Builder quote": "బిల్డర్ కొటేషన్",
  "AI reads dealer, items and total": "AI డీలర్, వస్తువులు, మొత్తం చదువుతుంది", "AI reads number, dates and status": "AI నంబర్, తేదీలు, స్థితి చదువుతుంది",
  "Take photo": "ఫోటో తీయండి", "Choose file": "ఫైల్ ఎంచుకోండి", "Upload": "అప్‌లోడ్", "Save": "సేవ్ చేయండి", "Cancel": "రద్దు",
  "Check and save": "చెక్ చేసి సేవ్ చేయండి", "Save bill": "బిల్లు సేవ్ చేయండి", "Save permission": "అనుమతి సేవ్ చేయండి", "Send for review": "సమీక్షకు పంపండి",
  "Paid": "చెల్లించారు", "Part paid": "కొంత చెల్లించారు", "On credit": "అప్పు", "In review": "సమీక్షలో",
  "Dealer": "డీలర్", "Bill no.": "బిల్లు నం.", "Date": "తేదీ", "Items": "వస్తువులు", "Total": "మొత్తం", "Stage": "దశ", "Due date": "గడువు తేదీ", "Amount paid": "చెల్లించిన మొత్తం",
  "You owe dealers": "డీలర్లకు బాకీ", "Money is hidden for your role": "మీ పాత్రకు డబ్బు వివరాలు కనిపించవు", "Ask the owner if you need it.": "అవసరమైతే యజమానిని అడగండి.",
  "Language": "భాష", "Theme": "థీమ్", "Sign out": "సైన్ అవుట్", "Sign in": "సైన్ ఇన్",
  "Approved": "ఆమోదించారు", "Applied": "దరఖాస్తు చేశారు", "Not started": "మొదలవలేదు", "Rejected": "తిరస్కరించారు",
  "Nothing here yet": "ఇక్కడ ఇంకా ఏమీ లేదు",
  "What was done": "ఏమి పూర్తయింది", "What was not done": "ఏమి కాలేదు", "Plan for tomorrow": "రేపటి ప్లాన్", "Materials used": "వాడిన సామగ్రి",
  "Photos": "ఫోటోలు", "Add today's update": "ఈ రోజు అప్‌డేట్ జోడించండి",
  "In": "వచ్చారు", "Out": "వెళ్లారు", "Mark in": "రాక నమోదు", "Mark out": "వెళ్లడం నమోదు", "Not here": "రాలేదు",
  "Report a problem": "సమస్య తెలియజేయండి", "Open": "తెరిచి ఉంది", "Resolved": "పరిష్కరించారు",
  "Request material": "సామగ్రి కావాలి", "Phone or email": "ఫోన్ లేదా ఈమెయిల్", "Password or PIN": "పాస్‌వర్డ్ లేదా PIN",
  "You can't open this page": "మీరు ఈ పేజీ తెరవలేరు",
  "House plan": "ఇంటి ప్లాన్", "Materials & cost": "సామగ్రి & ఖర్చు",
};

export type Locale = "en" | "te";
export const tr = (locale: string) => (s: string) => (locale === "te" && TE[s]) || s;
