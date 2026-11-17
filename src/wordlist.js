// A small list of the kinds of base words people actually pick.
// Real attackers use lists of millions (e.g. the "rockyou" leak). A few hundred
// is plenty to crack weak passwords instantly in a classroom demo.
// The cracker also mutates each of these (add digits, capitalise, leetspeak),
// which multiplies the coverage enormously.

export const COMMON = [
  // the evergreen worst passwords
  "password", "123456", "12345678", "123456789", "1234567890", "qwerty",
  "abc123", "111111", "000000", "121212", "iloveyou", "admin", "welcome",
  "login", "letmein", "monkey", "dragon", "master", "sunshine", "princess",
  "football", "baseball", "superman", "batman", "trustno1", "shadow",
  "michael", "jordan", "hunter", "freedom", "whatever", "qwertz", "asdf",
  "asdfgh", "zxcvbn", "password1", "pass", "secret", "test", "hello",
  "money", "love", "google", "facebook", "minecraft", "roblox", "fortnite",
  // common first names (incl. Hungarian ones kids use)
  "anna", "peter", "david", "jozsef", "janos", "laszlo", "zoltan", "gabor",
  "tamas", "balazs", "bence", "mate", "adam", "daniel", "kristof", "marci",
  "dani", "jani", "pisti", "feri", "kata", "eszter", "dora", "reka", "zsofi",
  "hanna", "lilla", "emma", "nora", "viktor", "sanyi", "jancsi", "juliska",
  // words/teams/stuff
  "budapest", "magyar", "szeretlek", "kutya", "macska", "foci", "fradi",
  "barcelona", "realmadrid", "ronaldo", "messi", "pokemon", "naruto",
  "summer", "winter", "spring", "autumn", "flower", "angel", "ninja",
  "chocolate", "cookie", "banana", "apple", "orange", "purple", "yellow",
  "computer", "internet", "samsung", "iphone", "android", "gamer", "player",
  // more Hungarian first names + the nicknames kids actually type
  "lili", "lilien", "liliana", "luca", "lujza", "flora", "fanni", "dorka",
  "boglarka", "bogi", "greta", "vivien", "vivi", "niki", "nikolett", "bianka",
  "blanka", "csenge", "kinga", "zita", "timi", "timea", "agnes", "agi", "ildi",
  "ildiko", "zsuzsi", "zsuzsa", "kati", "panni", "panka", "sara", "sari",
  "roza", "rozi", "erika", "moni", "monika", "kriszti", "krisztina", "bea",
  "edit", "edina", "petra", "patricia", "szofi", "zsanett", "kitti", "virag",
  "gergo", "gergely", "berci", "misi", "miklos", "matyi", "matyas", "soma",
  "aron", "akos", "attila", "arpad", "bela", "csaba", "dominik", "domi",
  "ferenc", "gyuri", "gyorgy", "hunor", "imre", "istvan", "isti", "karoly",
  "kevin", "levente", "levi", "lorinc", "marton", "norbert", "norbi", "oliver",
  "pal", "patrik", "patrick", "sandor", "szilard", "szabi", "szabolcs", "tibi",
  "tibor", "vince", "zsolt", "zsombor", "benedek", "benji", "koppany", "nandi",
  "nandor", "roland", "roli", "robi", "robert", "gabi", "gabriella", "laci",
  // ordinary words kids pick
  "szerelem", "csillag", "angyal", "tunder", "pillango", "nyuszi", "cica",
  "kiskutya", "suli", "ovi", "iskola", "tanar", "jelszo", "titok", "hercegno",
  "sarkany", "egyszarvu", "tigris", "oroszlan", "delfin", "csoki", "fagyi",
  // a much broader set of common first names (Hungarian + international),
  // because "ordinary name + year" is the single most common weak pattern.
  // A real attacker's list has millions of these; ours just needs enough to
  // make the point that any common name falls instantly.
  "lena", "lea", "leah", "lia", "liza", "lizi", "mia", "maja", "maya", "zoe",
  "chloe", "sofia", "sophia", "sophie", "szofia", "emily", "olivia", "ava",
  "isabella", "bella", "amelia", "mila", "ella", "aria", "lucy", "grace",
  "lara", "clara", "klara", "julia", "juli", "julcsi", "laura", "lora",
  "noemi", "dalma", "dorottya", "dori", "anita", "andrea", "andi", "aniko",
  "alexa", "alexandra", "szandra", "csilla", "eniko", "evelin", "eva", "evi",
  "gizi", "henrietta", "heni", "ivett", "izabella", "janka", "jazmin",
  "johanna", "karola", "katalin", "lenke", "magdi", "magdolna", "margo",
  "maria", "mari", "marta", "melinda", "meli", "natalia", "orsi", "orsolya",
  "piroska", "rita", "sarolta", "stella", "szonja", "tekla", "terez", "tunde",
  "vanda", "veronika", "vera", "viola", "zsuzsanna", "panna", "rebeka", "rebi",
  "lenard", "leo", "leon", "mark", "marko", "benjamin", "adrian", "alex",
  "andras", "andris", "antal", "anti", "aurel", "botond", "boti", "csongor",
  "denes", "elek", "emil", "endre", "erik", "fabian", "gyula", "henrik",
  "huba", "ivan", "jakab", "jonas", "kalman", "kornel", "krisztian", "krisz",
  "lajos", "laji", "lehel", "lukas", "mihaly", "milan", "nathan", "olaf",
  "otto", "rafael", "robin", "samuel", "samu", "simon", "sebastian", "szilveszter",
  "teodor", "tivadar", "valter", "vencel", "zalan", "zeno", "zsigmond"
];
