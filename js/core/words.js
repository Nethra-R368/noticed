// The words Noticed listens for. Everything language-specific lives in this file.

// Things a class group talks about, and what you normally do with them.
export const OBJECTS = {
  // "Week 2 assessment" is work to hand in, an "internal assessment" is an exam
  assignment: [/\b(assignments?|assig?ments?|(?<!\b(?:internal|continuous|formative|summative|periodic|self|skill|online|final|semester)\s)assessments?|home ?works?|hw|problem sets?|psets?)\b/i, 'submit'],
  record: [/\b(records?|observation note ?books?|observation|journals?|manuals?|note ?books?)\b/i, 'submit'],
  abstract: [/\b(abstracts?|synopsis|proposals?)\b/i, 'submit'],
  // "Report at 8 am in the lab" is not a report to write
  report: [/(?<!(?:^|[,.;:!\n]|\b(?:should|must|to|kindly|please|pls|will|shall|can|may|students?|everyone|all))\s*)\breports?\b|\breports?\b(?!\s+(?:to|at|in|directly|sharp|here)\b)/i, 'submit'],
  project: [/\bprojects?\b/i, 'submit'],
  certificate: [/\bcertificates?\b/i, 'submit'],
  fee: [/\b(fees?|dues|payments?|challan)\b/i, 'pay'],
  registration: [/\b(registrations?|registartion|registering|enrol?lments?|applications?)\b/i, 'register'],
  form: [/\bforms?\b/i, 'register'],
  quiz: [/\bquiz(zes)?\b/i, 'attend'],
  exam: [/\b(exams?|examinations?|mid-?terms?|mid-?sems?|end-?sems?|internals?|cia|(?:cat|iat?|ut)\s*[-–]?\s*(?:[1-4]|i{1,3}))\b/i, 'attend'],
  test: [/\btests?\b/i, 'attend'],
  viva: [/\bviva\b/i, 'attend'],
  review: [/\breviews?\b/i, 'attend'],
  presentation: [/\b(presentations?|ppt)\b/i, 'attend'],
  seminar: [/\b(seminars?(?!\s+halls?)|webinars?|workshops?|orientation|guest lecture|(?:placement|tech|technical|guest|alumni|expert|invited|career|motivational|industry)\s+talks?)\b/i, 'attend'],
  session: [/(?<!\b(?:forenoon|afternoon|morning|evening|same|exam|both|this|two|2|academic|in one|in a|single|three|four)\s)\bsessions?\b(?!\s*(?:\d|time|timing))|\bhangouts?\b/i, 'attend'],
  event: [/\b(camps?|fests?|hackathons?|competitions?|contests?|industrial visits?|field trips?|rehearsals?|auditions?|ceremony|symposiums?|conferences?|conclaves?|convocation|farewell|inauguration|valedictory|(?:sports|annual|college|hostel|graduation|freshers'?) day|(?:class|group|batch|department|dept) photo\w*|photo ?shoot|(?<!\b(?:next|every|each|first|a|an|one|two|three|four|five|six|seven|ten|\d+)\s)working day|(?:college|campus|classes) re-?opens?)\b/i, 'attend'],
  demo: [/\b(demos?|demonstrations?)\b/i, 'attend'],
  interview: [/\binterviews?\b|(?<!\b(?:in|to|into|on|from|google|g|pen|hard|disk|test|the|our|my|a|class|shared|common|dept|department)\s)\bdrive\b(?!\s+(?:links?|folders?|files?)\b)/i, 'attend'],
  lab: [/\b(labs?|practicals?)\b/i, 'attend'],
  class: [/\b(class(es)?|lectures?|tutorials?)\b/i, 'attend'],
  meeting: [/\b(?:(?:a|the|our|team|staff|club|class|dept|department|online|zoom|parents?)\s+meeting|meeting\s+(?:is|will|at|on|scheduled))\b/i, 'attend'],
};
export const EVENTS = ['quiz', 'exam', 'test', 'viva', 'review', 'presentation', 'seminar', 'session', 'event', 'demo', 'interview', 'lab', 'class', 'meeting'];
export const objectKey = (word) => Object.keys(OBJECTS).find((k) => OBJECTS[k][0].test(word)) || null;
export const objectsOf = (t) => new Set(Object.keys(OBJECTS).filter((k) => OBJECTS[k][0].test(t)));

// What someone is being told to do. The earliest one in the sentence wins.
export const VERBS = [
  ['pay', /\b(pay|payment|be paid|remit)\b/i],
  ['submit', /\b(submit(?:ted|ting)?|submission|upload(?:ed|ing)?|hand in|turn in|handed over)\b/i],
  ['register', /\b(register|registration|registartion|enrol|enroll|apply|sign ?up|fill(?:ed)?(?: up| in| out)?)\b/i],
  ['bring', /\b(bring|carry|wear)\b/i],
  ['attend', /\b(attend|be present|assemble|report (?:to|at|in|directly))\b/i],
];

export const DEADLINE = /\b(deadline|last (?:date|day)|due(?!\s+to\b)|clos(?:es?|ing)|will (?:be )?closed?|on or before|no later than|open (?:till|until|from)|(?:live|available|active|valid) (?:till|until|up ?to))\b/i;
export const BY = /\b(by|before|till|until|til|latest|within|up ?to|on or before)\s*:?\s*(?:the\s+|this\s+|next\s+|coming\s+)?$/i;

// Changes to something already announced.
export const CANCEL = /\b(cancel+ed(?!\s+out\b)|called off|suspended|(?:class(?:es)?|labs?|lectures?|sessions?|exams?|tests?|quiz|meeting) cancel(?!\s+(?:if|only|the|your|my)\b)|not happening|(?:will|shall|would) not (?:be (?:conducted|held)|happen|take place)|won'?t (?:be (?:conducted|held)|happen|take place)|(?:could|can) ?not (?:conduct|hold|have|take)\s+(?:the\s+|our\s+|any\s+)?(?:[\w'-]+\s+){0,3}?(?:class(?:es)?|labs?|exams?|tests?|quiz|lecture|meeting|session|viva|review)|(?:no|won'?t have|will not have)\s+(?:the\s+|any\s+)?(?:class(?:es)?|labs?|exams?|tests?|quiz(?:zes)?|lecture|meeting))\b/i;
// Words that take a thing off its old day.
export const MOVED = /\b(?:post ?poned?|re-?scheduled?|shifted|moved|pre-?poned?|pushed|deferred|put off|extended)\b/i;
export const CHANGE = /\b(post ?poned?|deferred|put off|postponement|extended|extending|extension|extention|prepone[d]?|pre-poned|re-?schedul\w*|shifted|moved(?: up| back)?|changed(?: to)?|pushed(?: back)?|advanced to|correction|corrected|revised|new (?:date|deadline|time)|instead|will now be|is now (?:on|due))\b/i;
// "No need to submit the record tomorrow": nothing to do, and possibly a change to something already listed.
export const NO_NEED = /\b(?:no need|not? necessary|not required|not compulsory|need not|needn'?t|(?:do|does)(?: not|n'?t) (?:have|need)|don'?t (?:have|need))\b/i;
// "Please ignore my previous announcement": the last change is taken back.
export const TAKE_BACK = /\b(?:ignore|disregard|forget)\s+(?:my|the|that|this|our)?\s*(?:previous|last|above|earlier|prev|that|this)?\s*(?:announcement|message|msg|notice|post|update)\b/i;
export const NO_CHANGE = /\b(no (?:further )?extensions?|(?:has |have )?not (?:been |be |to )?(?:extend(?:ed)?|postponed|changed)|won'?t be extended|cannot be extended|no change|unchanged|remains? the same|as before)\b/i;

// A day off changes every plan made for that day. "We leave on Saturday" is not one.
const DAY_OFF = /\b(?:holidays?|vacation|(?:study|semester) (?:leave|break)|all (?:the )?classes (?:are|stand|will be|remain) (?:cancel+ed|suspended|called off)|classes (?:are |will be |stand |remain )?suspended|no classes(?=\s+(?:today|tomorrow|on|from|for|due|till|§|$))|no college|college\s+(?:is\s+|will be\s+|remains?\s+)?(?:closed|leave|off)|(?<!\b(?:i|we|you|u|they|he|she|to|no|will|can|my|sick|on)\s+)leave\s+(?:is\s+)?(?:declared|announced|for\s+(?:all|college|students|everyone)|(?:tomorrow|today|on)\b))\b/i;
// From a classmate it has to be about the college, not about their own weekend.
const DAY_OFF_FIRM = /\b(?:no college|college\s+(?:is\s+|will be\s+)?(?:closed|leave|off)|college\s+holiday|(?:holiday|leave)\s+(?:is\s+)?(?:declared|announced|for\s+(?:all|college|students)))\b/i;
export const isDayOff = (t, official) => (official ? DAY_OFF : DAY_OFF_FIRM).test(t);
// "All classes are cancelled tomorrow": the college may still be open.
export const ONLY_CLASSES = /\bclasses\b/i;

// Statements that carry a date but ask nothing of you.
export const INFO_ONLY = /\b(hall ?tickets?|admit cards?|solutions?|answer keys?|results?|marks|grades?|scores?|videos?|slides?|lecture notes?|recordings?|materials?)\b[^.]*\b(available|availed|released|posted|uploaded|published|declared|announced|live|out|displayed|downloaded)\b/i;
// "hw r u" is not homework.
export const SMALL_TALK = /\bhw\s+(?:r|are|is|u|do|to|abt|about|much|many|come|long)\b/gi;
// "The next assignment will be released on Monday" says when something appears, not when it is due.
export const RELEASE = /\b(?:will be|to be|(?:is|are|has been|have been)(?:\s+(?:now|also|being))*)\s+(?:released|live|uploaded|posted|published|shared|opened|open|announced|given|provided|made available|available|displayed)\b|\b(?:will|shall|we are|we're)\s+(?:be\s+)?(?:releas\w+|upload\w*|post(?:ing)?|publish\w*|shar(?:e|ing)|announc\w+|open(?:ing)?)\b|\bcourse\s+(?:\w+\s+)?(?:begins?|starts?)\b|\brelease of\b/i;
// "If you have filled the form but not paid, ..." sets a condition; the instruction comes after the comma.
export const CONDITION = /\b(?:only\s+)?(?:if|unless|once|after)\s+you\s+(?:have|had|are|do|did)\b[^,.!?\n]*/gi;
// "If you have already paid ..." is not an instruction to pay.
export const ALREADY = /\b(?:if you )?(?:have|has|had|already|successfully|got|just got|officially|i'?m|am)\s+(?:been\s+|not\s+(?:yet\s+)?)?(?:registered|paid|submitted|applied|uploaded|filled)(?:\s+and\s+(?:registered|paid|submitted))?(?:\s+successfully)?\b/gi;
export const PAST = /^\W*(?:(?:i|we|just|already|finally)\s+)*(?:submitted|paid|registered|completed|finished|uploaded)\b|\b(?:is|are|got|get) (?:now |already )?over\b|\b(?:was|were|had been)\s+(?:open|due|held|available|on|closed|supposed)\b|\b(?:done|paid|made|received|submitted|completed)\s+(?:till|until|up ?to)\s+(?:today|now|date|yesterday)\b|\b(?:has|have) been (?:refunded|received|credited|processed|evaluated)\b/i;
// Someone talking about their own plans.
export const PERSONAL = /^\W*(?:let'?s|let us|shall we|we (?:can|could|should))\b|^\W*(i|i'?m|im|i'?ll|ill|i'?ve|ive|my|he|she|they|u|ur)\b|\b(?:i am|i'm|im|i was|we are|we were)\s+\w+ing\b|\b(?:my|his|her)\s+(?:\w+\s+)?(?:class(?:es)?|exams?|tests?|lectures?|labs?|interview|meeting|project|presentation)\b/i;

export const OFFICIAL = /(\(cr\)|\bcr\b|\bdr\.?\s|\bprof\.?\b|\bprofessor\b|\bsir\b|\bma'?am\b|\bmadam\b|\bhod\b|\bfaculty\b|\bstaff\b|\btpo\b|\boffice\b|\bclass rep|\brepresentative\b|\bcoordinator\b)/i;

// Parts that belong to a bigger thing: a "CN mini project" has an abstract, a report and a demo.
export const PARTS = { project: ['abstract', 'report', 'demo', 'presentation', 'review', 'viva', 'form', 'registration'], event: ['registration', 'form', 'fee', 'certificate', 'report'], seminar: ['registration', 'form', 'fee'], exam: ['fee', 'form', 'registration'] };

// What is left of "turf cancelled due to rain" is "turf": something this list knows nothing about.
const FILLER = new Set(('now again so finally sir maam mam madam miss said says told saying it guys sorry update updated please note everyone due technical issue reason reasons some many few request requested requests team teams based ' +
  'postponed cancelled canceled extended changed shifted moved rescheduled preponed called off happening instead new date day time deadline another more later earlier same friends team bro da di dude yes no ok okay ah aa then also only just still yet ' +
  'days week weeks hour hours final confirmed official officially circular came come got get give given will would when what which is was are has have had be been to till').split(' '));
export const strangers = (text) => wordsOf(text.replace(/\b(?:due to|because of|because|since|as)\b[^,.]*$/i, ' ')).filter((w) => !FILLER.has(w) && !/^\d/.test(w));

// Words that say nothing about what an item is.
export const STOP = new Set(('the a an and or to of for in on at by is are be will must should all guys pls please before after your you we our it this that ' +
  'with from dear students student candidate candidates learner learners good morning same time am pm hrs only not no hi hello ok if want who has have been can do does any each its ' +
  'due date deadline last extended extension extend till until upto up available released posted live now find outline section under course ' +
  'jan feb mar apr may jun jul aug sep sept oct nov dec january february march april june july august september october november december ' +
  'mon tue wed thu fri sat sun monday tuesday wednesday thursday friday saturday sunday today tomorrow tmrw tonight st nd rd th').split(' '));
const NOT_SUBJECT = new Set(('ID CR TA IIT IIIT NIT NPTEL TPO PM AM HOD PDF URL IMP PLS NA NB PS EOD LMS FYI IST HRS PPT QR RS INR LH AC TV PG UG LOL OMG BTW RIP GN GM HBD PTO ' +
  'CSE ECE EEE CSBS BME MBA MCA BCA BBA CIA SC ST OBC PAN KYC UPI OTP SMS GPS USB JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC MON TUE WED THU FRI SAT SUN FAQ DOB NOC BSC MSC PHD').split(' '));

export const wordsOf = (t) => (t.toLowerCase().match(/[a-z0-9\u0b80-\u0bff\u0900-\u097f]+/g) || []).filter((w) => !STOP.has(w) && (w.length > 1 || /\d/.test(w)));

// Who a notice is for ("3rd years", "CSE-B", "Batch 2"). Shown separately, so it is cut from names.
export const DEPTS = 'CSE|ECE|EEE|MECH|CIVIL|AIDS|AIML|CSBS|BME|CHEM|BIOTECH|MBA|MCA|BCA|BBA|BCOM';
const LETTERS = '[A-F](?:\\s*(?:,|and|&|\\/)\\s*[A-F])*';
const YEAR = '(?:1st|2nd|3rd|4th|first|second|third|fourth|final|i{1,3}|iv)';
const FOR_WHOM = new RegExp(`\\b(?:only\\s+)?(?:for\\s+)?(?:${YEAR}(?:\\s*(?:,|and|&|\\/)\\s*${YEAR})*\\s*-?\\s*(?:yrs?|years?)(?:\\s+students?)?|batch\\s*-?\\s*(?:\\d|[a-d]\\d?)|[a-d]\\d\\s+batch|hostell?ers?|hostelites?|day\\s?scholars?)\\b(?:\\s+only)?`, 'gi');
const FOR_DEPT = new RegExp(`\\b(?:(?:${DEPTS})(?:\\s*-?\\s*${LETTERS})?\\s+(?:students?|sec(?:tion)?s?)|(?:${DEPTS})\\s*-\\s*${LETTERS}|[Ss]ec(?:tion)?s?\\s*-?\\s*${LETTERS})\\b(?:\\s+only)?`, 'g');
export const cutAudience = (t) => t.replace(FOR_WHOM, ' § ').replace(FOR_DEPT, ' § ');

// Subject codes such as DBMS or OS, and subject names such as "maths".
// Codes seen anywhere in the chat in capitals are then also recognised in small letters.
const SUBJECT_WORDS = /\b(maths?|mathematics|physics|chemistry|biology|english|tamil|hindi|kannada|telugu|malayalam|sanskrit|french|german|japanese|python|java|mechanics|thermodynamics|electronics|signals|networks?|graphics|economics|statistics|accounts|accountancy|history|geography|civics|commerce|botany|zoology|microprocessors?|calculus|algebra)\b/gi;
// Short English words that are not subject codes even when shouted.
const PLAIN = new Set(('am an as at be by do go he hi if in is it me my no of oh ok on or re so to up us we ' +
  'act add age ago aid aim air all and any are art ask ate bad bag bar bed big bit box boy bro bus but buy bye can cap car cat cry cup cut dad day did die dog due ear eat egg end eve eye fan far fat fee few fit fix fly for fun gap gas get god got gun guy had has hat her hey him his hit hot how ice ill ink its job joy key kid kit lab law lay led leg let lie lot low mad man map mat may men met mix mom mum net new nor not now odd off oil old one our out own pan pay pen per pet pls put ran rat raw red rid row run sad sat saw say sea see set she shy sir sit six sky son sub sum sun tax tea ten the tho thx tie tip top toy try two use van via wan war was way web wet who why win won yep yes yet you zip').split(' '));
// Longer codes are only trusted when they cannot be read as a word (DBMS, MPMC), or are well known.
const LONG_CODES = new Set(['OOPS', 'OOAD', 'OOSE', 'ADBMS', 'EMFT', 'MEFA', 'AIML', 'ESIOT', 'DAIOT']);
const isCode = (w) => !NOT_SUBJECT.has(w) && !PLAIN.has(w.toLowerCase()) && (w.length <= 3 || LONG_CODES.has(w) || !/[AEIOUY]/.test(w));
export function codesIn(t) {
  const letters = t.replace(/[^A-Za-z]/g, '');
  // A sentence typed all in capitals tells us nothing about codes.
  if (letters.length > 12 && letters.replace(/[^A-Z]/g, '').length / letters.length > 0.6) return [];
  return (t.match(/\b[A-Z]{2,6}\b/g) || []).filter(isCode);
}
// Codes most Indian engineering colleges use, so they are recognised even when nobody typed them in capitals.
export const USUAL_CODES = ['DBMS', 'OS', 'CN', 'DAA', 'TOC', 'COA', 'DSA', 'OOPS', 'OOAD', 'ML', 'NLP', 'DSP', 'VLSI', 'EVS', 'MPMC', 'CNS', 'IOT', 'DLD', 'ADC', 'EMFT', 'PPS', 'WT', 'BEEE'];
export function subjectsOf(t, known) {
  const out = new Set(codesIn(t));
  for (const m of t.matchAll(SUBJECT_WORDS)) out.add(m[1].toUpperCase().replace(/^MATH(EMATIC)?S?$/, 'MATHS').replace(/^(NETWORK|MICROPROCESSOR)S$/, '$1'));
  if (known) for (const w of t.toLowerCase().match(/\b[a-z]{2,6}\b/g) || []) if (known.has(w.toUpperCase()) && !PLAIN.has(w)) out.add(w.toUpperCase());
  return out;
}

// The words that tell two things of one kind apart: "exam" in "exam fee", "hostel" in "hostel fee".
export const modifiersOf = (name, head) => new Set(wordsOf(name).filter((w) => !(head && OBJECTS[head][0].test(w)) && !/^(link|submission|submitting|online|copy|details|\d+)$/.test(w)));

// "Week 4 assignment" and "Week 4 programming assignment" are two different things.
const KIND = /\b(programming|coding|lab|theory|practical|written|online|offline|model|mini|main|group|individual|peer|graded|ungraded|mess|hostel|bus|tuition|library)\b/gi;
export const kindOf = (text) => new Set((text.toLowerCase().match(KIND) || []));

// Numbers that name a thing: "Week 5 Assignment 5", "2nd review", "Unit 3".
// Two items whose numbers disagree are never the same item.
const NAMED = '(cat|iat|ia|ut|assignment|assigment|assessment|home ?work|hw|quiz|lab|experiment|exp|unit|module|week|chapter|project|test|cia|internal|round|phase|part|review|tutorial|milestone|sem|semester|problem set)';
const ORDINAL = { first: 1, second: 2, third: 3, fourth: 4, forth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, final: 99 };
export function labelsOf(text, taken = []) {
  const out = {};
  const free = (i, n) => !taken.some((s) => i < s.end && i + n > s.index);
  const key = (k) => k.toLowerCase().replace(/\s/g, '').replace(/^hw$|^homework$|^assigment$|^assessment$/, 'assignment').replace(/^exp$/, 'experiment').replace(/^semester$/, 'sem');
  for (const m of text.matchAll(new RegExp(`\\b${NAMED}s?\\s*(?:no\\.?|number|#|-|:)?\\s*(\\d{1,2})\\b(?!\\s*(?:%|marks|days|am|pm|hrs))`, 'gi'))) {
    const at = m.index + m[0].length - m[2].length;
    if (free(at, m[2].length)) out[key(m[1])] ??= +m[2];
  }
  for (const m of text.matchAll(new RegExp(`\\b(?:(\\d{1,2})(?:st|nd|rd|th)|(${Object.keys(ORDINAL).join('|')}))\\s+${NAMED}\\b`, 'gi'))) {
    if (free(m.index, m[0].length)) out[key(m[3])] ??= m[1] ? +m[1] : ORDINAL[m[2].toLowerCase()];
  }
  return out;
}

// ---------- Tamil-English and Hindi-English ----------
// Class groups in India mix languages: "naalaikku kulla record submit pannunga".
// Known words are swapped for English ones before reading; the original message is always kept.
const LOCAL = [
  // Tamil typed in English letters
  [/\b(?:naalai|naala|nala|nalai|naalaiku|nalaiku|naalaikku|nalaikku|nalikku|naalikku|naliku)\s*(?:maru ?naal|maruna[a]?l)\b/gi, 'day after tomorrow'],
  [/\b(?:naal[ae]?n?nik+u|nalannik+u|naalannaik+u|nalanaik+u)\b/gi, 'day after tomorrow'],
  [/\b(?:naalaik?ku|nalaik?ku|naalaiku|nalikku|naalikku|naliku|naalaki|nalaki|naalai)\b/gi, 'tomorrow'],
  [/\b(?:inn?aik?ku|inn?ik+u|innaiku|inaiki)\b/gi, 'today'],
  [/\b(?:nethu|neththu|nethiku)\b/gi, 'yesterday'],
  [/\b(?:thin?gal|thingat?)\s*k[iy]zhamai\b/gi, 'monday'], [/\bsevvai(?:\s*k[iy]zhamai)?\b/gi, 'tuesday'], [/\bpu(?:d|dh)an(?:\s*k[iy]zhamai)?\b/gi, 'wednesday'],
  [/\bviyazh?an(?:\s*k[iy]zhamai)?\b/gi, 'thursday'], [/\bvelli(?:\s*k[iy]zhamai)?\b/gi, 'friday'], [/\bsani(?:\s*k[iy]zhamai)\b/gi, 'saturday'], [/\bnya+[iy]?r[u]?(?:\s*k[iy]zhamai)?\b/gi, 'sunday'],
  [/\b(\d{1,2})\s*mani(?:kku|ku)?\b/gi, "$1 o'clock"],
  [/\bk?kulla(?:ye|yum)?\b|\bkulle\b/gi, 'deadline'],
  [/\b(?:kat+anum|kat+unga|kat+idunga|kat+iru?nga|kat+iyaganum)\b/gi, 'pay'],
  [/\b(?:kondu\s*(?:vaanga|vanga|varanum)|edu?thu?t?u?\s*(?:vaanga|vanga|varanum))\b/gi, 'bring'],
  [/\b(?:kudu?k?kanum|kodu?k?kanum|kudunga|kudu?thi?ru?nga)\b/gi, 'submit'],
  [/\b(?:thal+i\s*(?:vech\w*|vach\w*|po\w*|vaik\w*))\b/gi, 'postponed'],
  [/\b(?:maat+hi\w*|maathi\w*|maari\w*)\b/gi, 'changed'],
  [/\b(class|lab|exam|test|quiz|lecture)\s+(?:illa|kidaiyathu|kedayathu|nadakathu)\b/gi, 'no $1'],
  [/\bcancel\s+(?:aa?[iy]\w*|pan\w*)\b/gi, 'cancelled'], [/\bpostpone\s+(?:aa?[iy]\w*|pan\w*)\b/gi, 'postponed'], [/\bextend\s+(?:aa?[iy]\w*|pan\w*)\b/gi, 'extended'],
  [/\b(?:pann?unga|pann?anum|pann?idunga|pann?iru?nga|pann?iyaganum|seiyanum|seiyunga)\b/gi, ''],
  [/\b(?:iru?k+u|iruku|nadakum)\b/gi, ''],
  // Hindi typed in English letters
  [/\b(?:parso|parson)\b/gi, 'day after tomorrow'],
  [/\baaj\b/gi, 'today'],
  [/\bkal\b(?!\s*(?:tha|thi|the|gaya|gayi|hua|hui|ho gaya))/gi, 'tomorrow'],
  [/\bsomva+r\b/gi, 'monday'], [/\bmangalva+r\b/gi, 'tuesday'], [/\bbudhva+r\b/gi, 'wednesday'], [/\b(?:guruva+r|brihaspativa+r)\b/gi, 'thursday'],
  [/\bshukrava+r\b/gi, 'friday'], [/\bshaniva+r\b/gi, 'saturday'], [/\b(?:raviva+r|itva+r)\b/gi, 'sunday'],
  [/\b(\d{1,2})\s*baje\b/gi, "$1 o'clock"],
  [/\b(?:tak|se pehle|ke pehle)\b/gi, 'deadline'],
  [/\b(?:jama|jamaa)\s*(?:kar\w*|karna|karo)\b/gi, 'submit'], [/\bbhar(?:na|o|do| do| dena|iye)\b/gi, 'fill'],
  [/\b(?:leke|lekar|le)\s*(?:aana|aao|aaiye|aayein)\b/gi, 'bring'],
  [/\b(class|lab|exam|test|quiz|lecture)\s+(?:nahi|nahin|nhi)\s*(?:hai|hoga|hogi|h)?\b/gi, 'no $1'],
  [/\b(?:aage\s*(?:badh\w*|badha\w*))\b/gi, 'extended'],
  [/\bcancel\s+(?:ho|kar)\s*\w*\b/gi, 'cancelled'], [/\bpostpone\s+(?:ho|kar)\s*\w*\b/gi, 'postponed'], [/\bextend\s+(?:ho|kar)\s*\w*\b/gi, 'extended'],
  [/\b(?:karna|karo|kar do|kar dena|kijiye|karein|hai|hoga|hogi)\b/gi, ''],
  // Tamil script
  [/நாளை\s*மறுநாள்|நாளன்னைக்கு/g, 'day after tomorrow'], [/நாளைக்கு|நாளை/g, 'tomorrow'], [/இன்னைக்கு|இன்றைக்கு|இன்று/g, 'today'],
  [/திங்கட்?\S*கிழமை|திங்கள்/g, 'monday'], [/செவ்வாய்\S*/g, 'tuesday'], [/புதன்\S*/g, 'wednesday'], [/வியாழ\S*/g, 'thursday'], [/வெள்ளி\S*/g, 'friday'], [/சனி\S*/g, 'saturday'], [/ஞாயிறு\S*/g, 'sunday'],
  [/சமர்ப்பி\S*/g, 'submit'], [/கட்டணம்/g, 'fee'], [/கட்ட\s*(?:வேண்டும்|ணும்)|கட்டணும்|கட்டுங்க\S*/g, 'pay'], [/தேர்வு\S*/g, 'exam'], [/ஒத்திவை\S*|தள்ளி\S*/g, 'postponed'], [/ரத்து\S*/g, 'cancelled'], [/க்குள்|குள்ள/g, ' deadline'],
];
const LOCAL_HINT = /[\u0b80-\u0bff]|\b(naal|nala|nali|inn?[ai]|pann|kat+a|kat+u|kat+i|kulla|kulle|mani|kondu|edut|kudu|kodu|thal+i|maat|maari|illa|thing|sevv|pudh?an|viya|velli|sani|iruk|parso|aaj|kal|tak|baje|karna|karo|bhar|jama|nahi|nhi|aage|leke|somv|mangalv|budhv|guruv|shukr|shaniv|raviv|itv|cancel|extend|postpone)/i;

export function toEnglish(text) {
  if (!LOCAL_HINT.test(text)) return { text, swaps: [] };
  const swaps = [];
  let out = text;
  for (const [re, to] of LOCAL) {
    out = out.replace(re, (m, g1) => {
      const word = to.replace('$1', typeof g1 === 'string' ? g1 : '');
      swaps.push([m, word]);
      return word;
    });
  }
  return { text: swaps.length ? out.replace(/ {2,}/g, ' ').trim() : text, swaps };
}
