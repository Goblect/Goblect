export interface ChronicleResource {
  label: string;
  url: string;
}

export interface ChronicleResourceGroup {
  group: string;
  items: ChronicleResource[];
}

export const CHRONICLES_RESOURCE_GROUPS: ChronicleResourceGroup[] = [
  {
    group: 'Immediate Fraud, Scams & Account Recovery',
    items: [
      { label: 'India: Call 1930 Helpline Information (Financial Cyber Fraud)', url: 'https://cybercrime.gov.in/Webform/Crime_NodalGrivanceList.aspx' },
      { label: 'India: National Cyber Crime Reporting Portal FAQ', url: 'https://cybercrime.gov.in/Webform/FAQ.aspx' },
      { label: 'FTC: What to Do If You Were Scammed', url: 'https://consumer.ftc.gov/articles/what-do-if-you-were-scammed' },
      { label: 'FTC: Report Fraud (United States)', url: 'https://reportfraud.ftc.gov/' },
      { label: 'U.S. Identity Theft Recovery (IdentityTheft.gov)', url: 'https://www.identitytheft.gov/' },
      { label: 'FTC: Email or Social Media Hacked — What to Do', url: 'https://consumer.ftc.gov/consumer-alerts/2024/10/email-or-social-media-hacked-heres-what-do' },
      { label: 'Google: Secure a Compromised Account', url: 'https://support.google.com/accounts/answer/6294825?hl=en-im' },
    ],
  },
  {
    group: 'Malware, Ransomware & Device Safety',
    items: [
      { label: 'No More Ransom: Free Decryption Tools', url: 'https://www.nomoreransom.org/decryption-tools.html' },
      { label: 'FTC: Malware Protection, Detection & Recovery', url: 'https://consumer.ftc.gov/articles/malware-how-protect-against-detect-and-remove-it' },
      { label: 'Microsoft Defender Offline Scan Guide', url: 'https://learn.microsoft.com/en-us/defender-endpoint/microsoft-defender-offline' },
      { label: 'CERT-In: Cyber Swachhta Kendra (Botnet & Malware Cleaning)', url: 'https://www.cert-in.org.in/csk/index.html' },
      { label: 'CERT-In: Cybersecurity Awareness Booklets', url: 'https://www.cert-in.org.in/AwarenessBooklets.jsp' },
      { label: 'Chrome: Warnings About Unsafe Sites', url: 'https://support.google.com/chrome/answer/99020?co=GENIE.Platform%3DDesktop&hl=en-gb' },
    ],
  },
  {
    group: 'Passwords, Privacy, Encryption & Verification',
    items: [
      { label: 'NIST: Digital Identity & Password Guidance', url: 'https://csrc.nist.gov/pubs/sp/800/63/B/4/final' },
      { label: 'FIDO Alliance: Passkeys Explained', url: 'https://fidoalliance.org/passkeys/' },
      { label: 'Google: Account Security Checkup Guidance', url: 'https://support.google.com/accounts/answer/46526?hl=en' },
      { label: 'FTC: How to Recognize & Avoid Phishing Scams', url: 'https://consumer.ftc.gov/articles/how-recognize-avoid-phishing-scams' },
      { label: 'EFF: Surveillance Self-Defense (Main Hub)', url: 'https://ssd.eff.org/' },
      { label: 'EFF: Digital Safety Basics', url: 'https://ssd.eff.org/module-categories/basics' },
      { label: 'EFF: Security Glossary', url: 'https://ssd.eff.org/glossary/' },
      { label: 'EFF: Metadata Explained', url: 'https://ssd.eff.org/glossary/metadata' },
      { label: 'EFF: Keeping Your Data Safe (Backups & Devices)', url: 'https://ssd.eff.org/module/keeping-your-data-safe' },
      { label: 'EFF: What Is Browser Fingerprinting?', url: 'https://ssd.eff.org/module/what-fingerprinting' },
      { label: 'EFF: What to Know About Encryption', url: 'https://ssd.eff.org/module/what-should-i-know-about-encryption' },
      { label: 'EFF: Behind the One-Way Mirror (Tracking)', url: 'https://www.eff.org/wp/behind-the-one-way-mirror' },
      { label: 'Apple: Manage Location Metadata in Photos', url: 'https://support.apple.com/en-ie/guide/personal-safety/ips0d7a5df82/web' },
      { label: 'Microsoft: Get-FileHash PowerShell Reference', url: 'https://learn.microsoft.com/en-us/powershell/module/Microsoft.PowerShell.Utility/Get-FileHash' },
    ],
  },
];

export interface ChronicleEntry {
  id: string;
  badge: string;
  navTitle: string;
  topic: string;
  title: string;
  isPrologue?: boolean;
  story: string[];
  highlightQuote?: string;
  understandingTitle: string;
  understanding: string[];
  takeaways: string[];
  actionTitle: string;
  actionSteps: string[];
  trySafely?: string;
  relatedTool?: string;
  relatedTools?: Array<{ label: string; route: string }>;
  resources: ChronicleResource[];
}

export const CHRONICLES: ChronicleEntry[] = [
  {
    id: 'prologue',
    badge: 'Prologue',
    navTitle: 'The Legend of Goblect',
    topic: 'Origin Story',
    title: 'The Legend of Goblect',
    isPrologue: true,
    story: [
      'Long before humanity trusted the cloud, computers learned something extraordinary — they learned to protect. On 3 May 1962, password-protected computing was first demonstrated publicly. Historians call it a milestone in computer science. Goblect remembers it differently. According to Goblect, that was the day a strange digital organism quietly came into existence, born from the same instinct that taught computers how to keep secrets.',
      'Goblect belongs to a species unlike anything found in nature. It resembles a living digital Goblet Cell — just as biological goblet cells surround and protect living tissue, Goblect surrounds digital files with an impenetrable cryptographic shell.',
      'Unfortunately, Goblect developed a rather unhealthy obsession. It sincerely believes every file in existence belongs inside a .gob container. Documents, photos, videos, source code — everything. To Goblect, an unprotected file is simply waiting to be guarded.',
      'For decades, Goblect quietly watched over forgotten files wandering through digital space until 1 July 2026, when a developer named Sen stumbled across the peculiar creature while searching for a better way to preserve sensitive files. Every file offered to Goblect disappeared into its protective shell — yet Goblect never destroyed anything. It simply refused to let anyone else see it.',
    ],
    highlightQuote:
      'Goblect made four promises: never alter a file, never reveal its contents, never send it across a network, and preserve it exactly as received.',
    understandingTitle: 'The Pact & Why Goblect Hates Passwords',
    understanding: [
      'Instead of fighting the creature, humanity negotiated an agreement known as The Pact. Anyone may voluntarily offer a file to Goblect for protection, and Goblect keeps it sealed inside your own browser with zero servers involved.',
      'In return, humans are asked to remember exactly one thing: the Pact Password. If the password is forgotten, Goblect considers the offering permanent. No exceptions, no backdoors, and no recovery team.',
      'Passwords are the only force stronger than Goblect’s instinct to keep files forever. Every correct password forces Goblect to surrender one of its treasured offerings — which is why Goblect is not particularly fond of them, though it grudgingly provides local password tools so humans stop reusing "password123".',
    ],
    takeaways: [
      'Everything in Goblect runs locally inside your browser — nothing leaves your device.',
      'Encryption protects your files, while strong habits protect your daily digital life.',
      'The 13 chapters ahead follow Goblect, Mira, and Arun through real-world security challenges in plain, everyday language.',
    ],
    actionTitle: 'How to Read Goblect Chronicles',
    actionSteps: [
      'Read the chapters in order from Chapter 01 to Chapter 13 to build strong everyday security habits.',
      'Or jump straight to any topic on the left menu whenever you run into a real-world problem.',
      'If money, accounts, or safety are at immediate risk right now, jump directly to Chapter 13: When Things Go Wrong.',
    ],
    resources: [
      { label: 'EFF: Surveillance Self-Defense Basics', url: 'https://ssd.eff.org/module-categories/basics' },
    ],
  },
  {
    id: '01',
    badge: 'Chapter 01 of 13',
    navTitle: 'The Forgotten Password',
    topic: 'Passwords',
    title: 'The Forgotten Password',
    story: [
      'Mira had a peculiar talent: she could remember the password to every account she owned. Unfortunately, this was because they all had the same password.',
      'Goblect discovered this when Mira tried to open an old reading account. A message announced that somebody had signed in from an unfamiliar device. She changed the password by adding an exclamation mark and proudly declared the matter resolved.',
      '“Which other doors does the old key open?” asked Goblect.',
      'Mira began counting. Her shopping account, her email, a game she had abandoned years ago. The creature listened until the list became embarrassing, then placed thirteen imaginary keys on the table. They were identical.',
      'They started with her email, because email is where password-reset messages arrive. Mira installed a reputable password manager from its official source, chose a long master passphrase, and saved its recovery information somewhere safe. Each account received its own randomly generated password. By evening she could no longer recite the password to her shopping account — and for once, that was progress.',
    ],
    highlightQuote:
      '“If one key escapes, you have not lost one door. You have lost the independence of all thirteen.”',
    understandingTitle: 'Why Reusing Passwords Is So Risky',
    understanding: [
      'A password is a shared secret between you and a single website. When one company suffers a data breach, attackers take those leaked email-and-password pairs and automatically try them on banking, shopping, and email sites — a technique called credential stuffing.',
      'Simply adding a number or exclamation mark at the end (like changing "Summer2026" to "Summer2026!") barely slows attackers down because automated tools test predictable variations immediately.',
      'Length and uniqueness matter far more than weird symbols. A long passphrase made of random words is much harder to crack than a short password with clever spelling, and a password manager remembers every unique login so your brain does not have to.',
    ],
    takeaways: [
      'Use a completely different password for every account — especially your primary email and bank.',
      'Aim for length (14+ characters or a 5-word random passphrase) over hard-to-type tricks.',
      'Protect your password manager itself with a strong master password and two-factor authentication.',
      'Only change a strong, unique password if a breach is suspected or the service asks you to.',
    ],
    actionTitle: 'If Your Password May Have Leaked',
    actionSteps: [
      'Open the affected website directly from a clean, trusted device — never via a link in an unexpected email.',
      'Set a brand-new unique password, sign out all active sessions, and review recovery emails/phone numbers.',
      'Update every other account that shared that same or similar password, starting with email, banking, and your password manager.',
      'Turn on multi-factor authentication (MFA) or passkeys wherever available.',
    ],
    trySafely:
      'Open Goblect’s Password Generator to create two throwaway passwords, then compare a predictable guess like "Summer2026!" against a random password inside the Password Strength Analyzer.',
    relatedTool: 'Password Generator & Strength Analyzer',
    relatedTools: [
      { label: 'Password Generator', route: '/tools/password-generator/' },
      { label: 'Password Strength Analyzer', route: '/tools/password-analyzer/' },
    ],
    resources: [
      { label: 'NIST: Authentication & Password Guidance', url: 'https://csrc.nist.gov/pubs/sp/800/63/B/4/final' },
      { label: 'Google: Account Security Basics', url: 'https://support.google.com/accounts/answer/46526?hl=en' },
      { label: 'FIDO Alliance: About Passkeys', url: 'https://fidoalliance.org/passkeys/' },
    ],
  },
  {
    id: '02',
    badge: 'Chapter 02 of 13',
    navTitle: 'A Letter from Nobody',
    topic: 'Phishing',
    title: 'A Letter from Nobody',
    story: [
      'The message arrived at breakfast. It bore the logo of a delivery company and demanded a small payment to release Mira’s parcel. She happened to be expecting a parcel, which made the timing feel almost reassuring.',
      'Goblect examined the message without opening its link. “A convincing costume is not a certificate of identity.”',
      'Mira opened the delivery company’s official app on her own. Her parcel was already on its way, and no payment was due. Minutes later, a second message — apparently from her college — claimed she would lose email access unless she confirmed her password immediately. This time she phoned the college office using a number she already knew. They had sent nothing.',
      'Goblect was particularly offended by the word "urgent". It seemed to appear whenever someone wished Mira to stop thinking. Together they reported both messages and warned friends without forwarding live links.',
    ],
    highlightQuote:
      '“Every letter has a sender. The interesting question is whether it is the one it claims to be.”',
    understandingTitle: 'How Modern Phishing Works',
    understanding: [
      'Phishing is any trick designed to make you hand over a password, approve a payment, or install harmful software. It arrives via email, SMS, phone calls, QR codes, and chat apps.',
      'Modern phishing messages often have perfect grammar, genuine-looking logos, and even come from a friend’s compromised real account. You cannot rely on spotting spelling mistakes anymore.',
      'Attackers create artificial urgency ("act within 2 hours or your account closes") to push you into clicking before you pause to double-check through an independent channel.',
    ],
    takeaways: [
      'Treat sudden urgency, unexpected payment demands, or password requests as immediate warning flags.',
      'Never use the link, phone number, or reply button inside a suspicious message to verify it.',
      'Open the official app, type the website address yourself, or call a trusted saved number instead.',
    ],
    actionTitle: 'If You Received or Clicked a Phishing Link',
    actionSteps: [
      'If you only received the message: report it as phishing on the platform and delete it.',
      'If you clicked the link but entered nothing: close the page and check your Downloads folder to ensure nothing saved or ran.',
      'If you typed your password: change it immediately on a trusted device, revoke unknown sessions, and check Chapter 05.',
      'If you sent money or shared banking details: call your bank right away and follow Chapter 10.',
    ],
    trySafely:
      'Practice with a friend or family member: agree that neither of you will ever ask the other for an OTP, recovery code, or password over chat, and inspect suspicious links offline in Goblect’s URL Inspector before ever clicking.',
    relatedTools: [
      { label: 'URL Inspector & Tracker Cleaner', route: '/tools/url-privacy/' },
    ],
    resources: [
      { label: 'FTC: How to Recognize & Avoid Phishing', url: 'https://consumer.ftc.gov/articles/how-recognize-avoid-phishing-scams' },
      { label: 'FTC: What to Do If Scammed', url: 'https://consumer.ftc.gov/articles/what-do-if-you-were-scammed' },
      { label: 'CERT-In: Awareness Booklets (India)', url: 'https://www.cert-in.org.in/AwarenessBooklets.jsp' },
    ],
  },
  {
    id: '03',
    badge: 'Chapter 03 of 13',
    navTitle: 'The Invisible Footprints',
    topic: 'Metadata',
    title: 'The Invisible Footprints',
    story: [
      'Mira snapped a quick photo of Goblect sitting beside a sunlit window and prepared to upload it to a public group. Goblect admired the portrait, then quietly asked whether she intended to publish her home address as well.',
      '“It’s just a photograph of you,” Mira said.',
      '“It may also be a record of where your camera was standing,” Goblect replied.',
      'They inspected a copy and discovered hidden details tucked inside the image file: exact GPS coordinates, camera model, and the minute it was taken. Mira stripped the metadata from a copy, then Goblect pointed at the window. A street sign outside was still clearly visible in the glass, and a reflection revealed even more.',
      'She cropped the window out of her sharing copy while keeping the untouched original safely in her private archive. Later, she checked a document before sharing it publicly and found old edit comments and her full name hidden in its properties too.',
    ],
    highlightQuote:
      'Information often hides in places the eye does not normally look — both inside file tags and inside the frame itself.',
    understandingTitle: 'What Metadata Reveals About You',
    understanding: [
      'Metadata is data about your file: GPS latitude and longitude, phone or camera model, creation timestamp, software used, author names, document revision history, and MP3 audio tags.',
      'Some social media platforms strip EXIF data on upload, while messaging apps, cloud links, forums, and email attachments often keep every tag intact. Relying on guesswork is risky.',
      'Even after stripping digital metadata, visual clues inside photos — street signs, school uniforms, reflections in sunglasses, or filenames like "Home_Gate_Photo.jpg" — can still give away private details.',
    ],
    takeaways: [
      'Always keep your original files privately, and scrub a separate copy before sharing publicly.',
      'Check both digital metadata (EXIF/XMP/tags) and visual background clues before posting photos.',
      'PDFs and Office documents also store author names, comments, and tracked edits — export clean copies when sharing externally.',
    ],
    actionTitle: 'If You Accidentally Shared Sensitive Metadata',
    actionSteps: [
      'Delete or restrict access to the public post or link immediately.',
      'Check if the file was mirrored or forwarded anywhere else and ask recipients or the platform to remove it.',
      'If there is a personal safety or stalking concern, use a safe device and reach out to a trusted support service before making abrupt changes.',
    ],
    trySafely:
      'Take a harmless photo of a desk or mug (not your home or face). Run a copy through Goblect’s Metadata Remover to see which EXIF or chunk tags were found and verify they are cleanly stripped.',
    relatedTool: 'Metadata Remover',
    relatedTools: [
      { label: 'Metadata Inspector & Scrubber', route: '/tools/metadata-manager/' },
      { label: 'Document & Image Redaction', route: '/tools/redaction/' },
    ],
    resources: [
      { label: 'EFF: What Is Metadata?', url: 'https://ssd.eff.org/glossary/metadata' },
      { label: 'Apple: Manage Location Metadata in Photos', url: 'https://support.apple.com/en-ie/guide/personal-safety/ips0d7a5df82/web' },
    ],
  },
  {
    id: '04',
    badge: 'Chapter 04 of 13',
    navTitle: 'The False Door',
    topic: 'Fake Websites',
    title: 'The False Door',
    story: [
      'A pop-up notice in Mira’s browser claimed a security check was incomplete. It looked official enough to have been printed by a government office, and instructed her to copy a command, open a system dialog, and press Enter.',
      'Goblect recoiled. “Why is a website asking you to operate your computer on its behalf?”',
      'They closed the tab immediately without touching anything. When Mira opened the real website from her saved bookmark, no such check existed. Later that afternoon, while searching for a free app, she spotted a sponsored search result whose web address was only one letter different from the real developer.',
      'Goblect sketched a tiny town on paper. Every shop could hang a sign reading BANK, but only one was the real bank — and a padlock on the front door only meant the door was locked, not that the shopkeeper was honest.',
    ],
    highlightQuote:
      'Goblect named the habit "door inspection." Mira simply called it taking three extra seconds.',
    understandingTitle: 'Padlocks, Lookalike Domains, and Fake Prompts',
    understanding: [
      'The HTTPS padlock icon only proves your connection to that specific website is encrypted in transit. Scammers can get HTTPS certificates for fake websites in minutes.',
      'Always read the actual main domain name right before the first single slash. For instance, "bank.example.login-verify.invalid" belongs to "login-verify.invalid", NOT "bank.example".',
      'A growing trick ("ClickFix" / fake CAPTCHA verification) asks you to copy a command into Windows Run, Terminal, or PowerShell to "prove you are human." Legitimate websites never ask you to run terminal commands to verify your browser.',
    ],
    takeaways: [
      'Bookmark your bank, email, and key accounts once verified, and always open them from your bookmarks.',
      'Be cautious with top "Sponsored" search results when downloading software.',
      'Never paste or run terminal commands instructed by a webpage or pop-up.',
    ],
    actionTitle: 'If You Visited or Interacted with a Fake Site',
    actionSteps: [
      'Close the tab immediately without clicking "Allow" or running anything.',
      'If you entered a login or password, change it immediately from a trusted device and enable MFA.',
      'If you downloaded and ran an installer or pasted a terminal command, disconnect from Wi-Fi/internet and follow Chapter 06.',
      'Report the deceptive site in your browser or search engine.',
    ],
    trySafely:
      'Practice reading domain names in Goblect’s URL Inspector: compare "https://login.example/account" vs "https://account.login.example.invalid/home", decode unfamiliar QR codes safely first, or inspect certificates locally.',
    relatedTools: [
      { label: 'URL Inspector & Tracker Cleaner', route: '/tools/url-privacy/' },
      { label: 'QR Code Generator & Safe Inspector', route: '/tools/qr-toolkit/' },
      { label: 'X.509 Certificate Inspector', route: '/tools/certificate-inspector/' },
    ],
    resources: [
      { label: 'Chrome: Warnings About Unsafe Sites', url: 'https://support.google.com/chrome/answer/99020?co=GENIE.Platform%3DDesktop&hl=en-gb' },
      { label: 'FTC: Recognize Phishing & Fake Sites', url: 'https://consumer.ftc.gov/articles/how-recognize-avoid-phishing-scams' },
    ],
  },
  {
    id: '05',
    badge: 'Chapter 05 of 13',
    navTitle: 'The Stolen Identity',
    topic: 'Account Takeover',
    title: 'The Stolen Identity',
    story: [
      'Mira received a message from Arun asking why she was selling concert tickets on her story. She was not selling anything. Seconds later, another friend sent a screenshot showing Mira’s profile messaging strangers for quick deposits.',
      'Goblect had her pick up a separate, trusted device. They went straight to the platform’s official recovery page and found an unfamiliar login session from another city plus a newly added recovery email.',
      'Because her primary email account was the reset hub for everything else, they locked down her email first, removed connected third-party apps, kicked out every active session, and updated her password. Then Mira warned her friends from a separate trusted channel — just in time to stop one friend from sending money.',
    ],
    highlightQuote:
      'Goblect wrote two questions on the desk: “Who can enter? And who can get back in?”',
    understandingTitle: 'Locking Both the Front Door and the Back Doors',
    understanding: [
      'Changing your password alone often is not enough after an account takeover. Attackers commonly leave behind active login sessions, malicious connected apps, mail-forwarding rules, or a secondary recovery email so they can walk right back in.',
      'Your primary email is the master key to almost every other account because password resets flow through it. Always secure it first during an incident.',
      'Identity theft can also happen outside your online accounts if someone misuses leaked ID documents, phone numbers, or personal details.',
    ],
    takeaways: [
      'Check active sessions, connected apps, forwarding rules, and recovery emails/phones whenever locking down an account.',
      'Never delete your last working recovery option until a new, safe one is tested and active.',
      'Warn contacts quickly through another channel if your account is messaging people.',
    ],
    actionTitle: 'Account Takeover Recovery Checklist',
    actionSteps: [
      'Use a clean, trusted device and go straight to the provider’s official account recovery page.',
      'Change your password, sign out of all other devices/sessions, and remove unrecognized connected apps.',
      'Check email filters and auto-forwarding rules for silent copies being sent elsewhere.',
      'If financial accounts or government IDs were exposed, alert your bank and file an official report (1930 / cybercrime.gov.in in India, or IdentityTheft.gov in the U.S.).',
    ],
    trySafely:
      'Open your main email provider’s Security Dashboard right now and review which devices are currently signed in and which recovery email or phone number is listed.',
    resources: [
      { label: 'Google: Secure a Compromised Account', url: 'https://support.google.com/accounts/answer/6294825?hl=en-im' },
      { label: 'FTC: Email or Social Media Hacked', url: 'https://consumer.ftc.gov/consumer-alerts/2024/10/email-or-social-media-hacked-heres-what-do' },
      { label: 'U.S. Identity Theft Recovery', url: 'https://www.identitytheft.gov/' },
      { label: 'India: National Cyber Crime Portal', url: 'https://cybercrime.gov.in/Webform/FAQ.aspx' },
    ],
  },
  {
    id: '06',
    badge: 'Chapter 06 of 13',
    navTitle: 'The Uninvited Guest',
    topic: 'Malware',
    title: 'The Uninvited Guest',
    story: [
      'Arun’s laptop had turned sluggish overnight. Pop-up ads appeared on websites that never had ads, and an unfamiliar browser extension had quietly appeared right after he installed a free PDF converter from a random download site.',
      'He asked Goblect whether removing the browser extension would fix everything. Goblect asked a harder question: “What else did that installer ask permission to change while it was running?”',
      'Arun unplugged his internet cable, turned off Wi-Fi, and used his phone to contact his college IT desk since the laptop held his school logins. He wrote down the filename and time he installed it without clicking it again. After backing up only plain documents and reinstalling the operating system cleanly from official media, he changed his passwords from a clean device.',
    ],
    highlightQuote:
      'Goblect never declares a machine safe merely because a quick scan shows a green checkmark.',
    understandingTitle: 'How Malware Sneaks In (and Why Quick Cleanups Can Miss It)',
    understanding: [
      'Malware includes spyware, info-stealers, adware, and ransomware. It usually arrives disguised inside cracked software, deceptive download buttons, unsafe browser extensions, or fake updates.',
      'Info-stealer malware can silently copy saved browser passwords and active login cookies in seconds without slowing your computer down at all.',
      'Keep your operating system and browser updated, install apps only from official stores or verified developer pages, and avoid granting Administrator permission unless you truly trust the installer.',
    ],
    takeaways: [
      'Disconnect a suspected infected device from Wi-Fi/network right away to stop data theft or spread.',
      'Do not trust random "PC cleaner" pop-ups or cold calls claiming to fix viruses.',
      'Change passwords from a separate, clean device — not on the suspected infected machine.',
    ],
    actionTitle: 'If You Suspect Malware on Your Device',
    actionSteps: [
      'Disconnect the device from Wi-Fi, Ethernet, and shared USB drives.',
      'Use a clean phone or second computer to change passwords for email, banking, and key accounts.',
      'Run built-in official security tools (such as Microsoft Defender Offline on Windows). If deep system infection occurred, back up plain personal files only and perform a clean OS reinstall.',
      'Monitor your accounts and bank statements for unusual activity.',
    ],
    trySafely:
      'Inspect a suspicious attachment’s real magic bytes inside Goblect’s File Type Inspector (without opening it) to verify whether its declared extension matches its real file format.',
    relatedTools: [
      { label: 'File Type & Magic-Byte Inspector', route: '/tools/file-inspector/' },
    ],
    resources: [
      { label: 'FTC: Protect Against & Remove Malware', url: 'https://consumer.ftc.gov/articles/malware-how-protect-against-detect-and-remove-it' },
      { label: 'Microsoft Defender Offline Guide', url: 'https://learn.microsoft.com/en-us/defender-endpoint/microsoft-defender-offline' },
      { label: 'CERT-In: Cyber Swachhta Kendra', url: 'https://www.cert-in.org.in/csk/index.html' },
    ],
  },
  {
    id: '07',
    badge: 'Chapter 07 of 13',
    navTitle: 'The Second Key',
    topic: '2FA & Passkeys',
    title: 'The Second Key',
    story: [
      'Goblect placed a locked chest on the desk that required two completely different keys to open. Mira immediately asked why she could not just make the first key longer and call it a day.',
      '“Because even the longest key fails if someone tricks you into handing it over,” Goblect answered.',
      'Mira switched on an authenticator app for her email, printed the provider’s backup recovery codes, and tucked the paper safely away. When her email offered a passkey, she learned her phone could verify her identity cryptographically to that exact website — meaning a fake lookalike website could not trick the passkey into unlocking.',
      'A few days later, a login approval prompt popped up on her screen while she was eating dinner. She hit Deny immediately and checked her security activity.',
    ],
    highlightQuote:
      'Two different keys mean stealing your password alone is no longer enough to unlock the door.',
    understandingTitle: 'Comparing 2FA Methods and Passkeys',
    understanding: [
      'Multi-Factor Authentication (MFA / 2FA) pairs something you know (a password) with something you have (an authenticator app, hardware key, or passkey).',
      'SMS text codes are far better than a password alone, though SIM-swap scams or real-time phishing pages can intercept them. Authenticator apps (TOTP) avoid SIM-swapping.',
      'Passkeys are even stronger: they bind cryptographically to the real website domain, so they refuse to work on fake lookalike phishing sites. Your fingerprint or PIN stays on your device — it is never sent to websites.',
    ],
    takeaways: [
      'Turn on 2FA or passkeys on your email, banking, password manager, and social accounts.',
      'Save your provider-issued backup recovery codes offline in a safe place in case you lose your phone.',
      'Never approve a random login prompt you did not just trigger yourself.',
    ],
    actionTitle: 'If You Get an Unexpected Prompt or Lose Your Phone',
    actionSteps: [
      'Tap Deny / Block on any login approval notification you did not start, then change your password.',
      'If you shared a 2FA code with a fake site or caller, treat the account as compromised immediately (Chapter 05).',
      'If your phone is lost or stolen, use your saved backup recovery codes to sign in from another device and remove the lost phone from trusted devices.',
    ],
    trySafely:
      'Pick one important account, turn on an authenticator app or passkey, and explore how 6-digit time-based 2FA codes actually work inside Goblect’s TOTP / HOTP Authenticator Lab.',
    relatedTools: [
      { label: 'TOTP / HOTP Authenticator Lab', route: '/tools/otp-authenticator/' },
    ],
    resources: [
      { label: 'FIDO Alliance: How Passkeys Work', url: 'https://fidoalliance.org/passkeys/' },
      { label: 'NIST: Authentication Guidance', url: 'https://csrc.nist.gov/pubs/sp/800/63/B/4/final' },
      { label: 'Google: Account Security Checkup', url: 'https://support.google.com/accounts/answer/46526?hl=en' },
    ],
  },
  {
    id: '08',
    badge: 'Chapter 08 of 13',
    navTitle: 'The Broken Seal',
    topic: 'File Integrity',
    title: 'The Broken Seal',
    story: [
      'Mira downloaded a large program over patchy Wi-Fi. Beside the download button, the developer listed a long string of letters and numbers labeled SHA-256. She asked Goblect whether it was a password.',
      'Goblect made two copies of a tiny note. In the second copy, Mira changed only a single period into a comma. When they ran both files through Goblect’s File Hash Creator, the two resulting codes looked completely unrecognizable from each other.',
      '“That string is a digital wax seal,” Goblect said. “If even a single byte changes during download, the seal breaks.”',
      'Mira checked her downloaded installer with Goblect’s Checksum Verifier against the code from the developer’s official page. Every character matched.',
    ],
    highlightQuote:
      '“A hash tells you whether a file matches an original copy — but always check who published that original hash.”',
    understandingTitle: 'What Hashes & Checksums Do (and Do Not Do)',
    understanding: [
      'A cryptographic hash (like SHA-256 or SHA-512) turns any file into a fixed-length digital fingerprint. Changing even one bit completely scrambles the fingerprint.',
      'Checksums let you verify that a large download did not get corrupted by a bad connection or swapped out in transit.',
      'Important nuance: a matching hash proves your file matches the reference hash you compared against — it does not automatically prove the author is honest. Always grab the expected checksum from the verified official source, and prefer SHA-256/SHA-512 over older MD5 or SHA-1.',
    ],
    takeaways: [
      'Use SHA-256 or SHA-512 to check important software downloads, backups, and shared files.',
      'If a checksum fails to match, do not open or install the file — re-download it from the official source.',
      'Use Goblect’s Checksum Verifier to compare either a file against a code, or two files directly against each other.',
    ],
    actionTitle: 'If a File Fails Checksum Verification',
    actionSteps: [
      'Do not run, install, or trust the mismatched file.',
      'Confirm you selected the exact same algorithm (SHA-256 vs SHA-512 vs MD5) listed on the source page.',
      'Re-download from the official website and verify again. If it still mismatches, contact the publisher.',
    ],
    trySafely:
      'Create two tiny text files that differ by one letter. Hash both with Goblect’s File Hash Creator, then test matching vs mismatching files in the Checksum Verifier.',
    relatedTool: 'File Hash Creator & Checksum Verifier',
    relatedTools: [
      { label: 'Hash & HMAC Calculator', route: '/tools/hash-hmac/' },
      { label: 'Checksum & Diff Verifier', route: '/tools/checksum-verifier/' },
      { label: 'Digital Signatures (Sign & Verify)', route: '/tools/digital-signatures/' },
    ],
    resources: [
      { label: 'Microsoft: Get-FileHash Documentation', url: 'https://learn.microsoft.com/en-us/powershell/module/Microsoft.PowerShell.Utility/Get-FileHash' },
      { label: 'EFF: Security Glossary', url: 'https://ssd.eff.org/glossary/' },
    ],
  },
  {
    id: '09',
    badge: 'Chapter 09 of 13',
    navTitle: 'The Keeper of Secrets',
    topic: 'Encryption',
    title: 'The Keeper of Secrets',
    story: [
      'Mira needed to send sensitive tax records to Arun. She considered uploading them to a cloud link with a random, hard-to-guess URL. Goblect reminded her that hiding a key under a clever doormat is not the same as locking the door.',
      'Instead, Mira picked a strong passphrase, sealed a copy inside a `.gob` file using Goblect’s File Encryptor, and tested decrypting it locally before deleting anything. She sent the encrypted `.gob` file over email and shared the passphrase with Arun over a separate trusted chat.',
      'Arun asked whether encryption still protected a file while it was open on an infected computer. Goblect shook its head: a locked safe protects what is inside while shut — it cannot stop someone looking over your shoulder once you open the door.',
    ],
    highlightQuote:
      'Never delete your original file until you have tested unlocking the encrypted copy and confirmed it opens cleanly.',
    understandingTitle: 'How File Encryption Protects Data',
    understanding: [
      'Encryption scrambles readable data so that without the secret key or password, it looks like random noise. Modern authenticated encryption (like AES-256-GCM used in Goblect) also detects if someone tampers with the encrypted file.',
      'Full-disk encryption (BitLocker on Windows, FileVault on Mac, built-in encryption on modern phones) protects your entire device if it is lost or stolen while locked.',
      'File-level encryption protects specific sensitive files when stored on USB drives, cloud folders, or sent across email — and keeps even the filename hidden inside Goblect’s double-layer `.gob` wrapper.',
    ],
    takeaways: [
      'Use a strong, unique password when encrypting — weak passwords can be guessed offline.',
      'Never transmit the encrypted file and its password in the exact same message or email.',
      'Remember: there is no password reset for true client-side encryption. Store your password safely.',
    ],
    actionTitle: 'If an Encrypted File or Password Is Exposed',
    actionSteps: [
      'If a password was leaked or overheard, re-encrypt a fresh copy with a brand-new strong password immediately.',
      'If an unencrypted sensitive file was sent by mistake, revoke link permissions right away and notify the recipient.',
      'Never upload a locked file to shady "guaranteed unlock" websites — real AES-256 encryption cannot be bypassed without the password.',
    ],
    trySafely:
      'Create a harmless note file, encrypt it into a `.gob` file using Goblect’s File Encryptor & Decryptor, try unlocking it with a wrong password to see it refuse, then unlock it with the right password.',
    relatedTool: 'File Encryptor & Decryptor',
    relatedTools: [
      { label: 'File & Text Encryptor', route: '/tools/file-encryptor/' },
      { label: 'Public-Key Encryption (JWE)', route: '/tools/asymmetric-encryption/' },
      { label: 'Shamir Secret Splitting', route: '/tools/secret-sharing/' },
      { label: 'Key & SSH Generator', route: '/tools/key-generator/' },
    ],
    resources: [
      { label: 'EFF: What to Know About Encryption', url: 'https://ssd.eff.org/module/what-should-i-know-about-encryption' },
      { label: 'EFF: Keeping Your Data Safe', url: 'https://ssd.eff.org/module/keeping-your-data-safe' },
    ],
  },
  {
    id: '10',
    badge: 'Chapter 10 of 13',
    navTitle: 'The Price of Trust',
    topic: 'Scams & Fraud',
    title: 'The Price of Trust',
    story: [
      'A caller told Arun his bank account was about to be frozen for suspicious activity. The voice sounded calm, knew his full name, and urged him to approve a small payment request right away to "verify" his account.',
      'Arun felt his heart race. Goblect calmly signaled him to hang up and dial the phone number printed on the back of his bank card instead. The real bank confirmed no freeze existed — the call was a scam.',
      'The very next week, Mira fell for a fake online seller who vanished right after receiving a small deposit. Instead of dwelling on embarrassment, Goblect helped her gather transaction IDs and screenshots immediately so she could alert her bank and file an official fraud report while minutes still counted. When a "recovery agent" messaged offering to get her money back for another fee, Mira recognized the second trap immediately.',
    ],
    highlightQuote:
      'Trust takes time to earn — sudden urgency, fear, or "too good to be true" deals never earn it.',
    understandingTitle: 'Recognizing Social Engineering & Payment Traps',
    understanding: [
      'Scammers manipulate emotions: fear ("police/tax/bank freeze"), urgency ("expires in 10 minutes"), authority ("tech support / boss"), or excitement ("guaranteed investment / prize").',
      'Caller ID numbers and even voices or short video clips can be spoofed or AI-generated. Always verify unusual money or credential requests by calling back on an independently known number.',
      'On payment apps like UPI, entering your PIN is for sending or authorizing outgoing money — you never enter a PIN or scan a "collect" QR code simply to receive money.',
    ],
    takeaways: [
      'Never share OTPs, bank PINs, card CVVs, or passwords with anyone who calls or messages you.',
      'Beware of "recovery scams" after losing money — nobody on social media can magically reverse bank transfers for an upfront fee.',
      'Act fast without shame: rapid reporting gives banks the best chance to freeze suspicious transfers.',
    ],
    actionTitle: 'If You Sent Money or Shared Banking Details',
    actionSteps: [
      'Call your bank or payment provider immediately using the official number on your card or inside your banking app to freeze cards or flag the transaction.',
      'Save transaction reference numbers, timestamps, screenshots, and phone/account details.',
      'In India, call 1930 immediately for financial cyber fraud and submit a report at cybercrime.gov.in. In the U.S., report at reportfraud.ftc.gov. Elsewhere, contact local official cybercrime channels.',
    ],
    trySafely:
      'Save your bank’s official fraud helpline number in your contacts right now (copied from the back of your card or official app), and agree on a family callback rule for unexpected money requests.',
    resources: [
      { label: 'India: Cybercrime Reporting Portal FAQ', url: 'https://cybercrime.gov.in/Webform/FAQ.aspx' },
      { label: 'India: Official 1930 Helpline Info', url: 'https://cybercrime.gov.in/Webform/Crime_NodalGrivanceList.aspx' },
      { label: 'FTC: What to Do If You Were Scammed', url: 'https://consumer.ftc.gov/articles/what-do-if-you-were-scammed' },
      { label: 'U.S. FTC Fraud Reporting', url: 'https://reportfraud.ftc.gov/' },
    ],
  },
  {
    id: '11',
    badge: 'Chapter 11 of 13',
    navTitle: 'The Day Everything Vanished',
    topic: 'Backups & Ransomware',
    title: 'The Day Everything Vanished',
    story: [
      'Arun opened his laptop one morning and discovered none of his project files would open. Every filename had changed, and a text note demanded cryptocurrency to unlock them. His first instinct was to plug in his external backup drive immediately.',
      'Goblect stopped his hand mid-air. The laptop was still infected — plugging in the backup drive could lock the backup too.',
      'They disconnected the laptop, left the backup drive unplugged, and asked IT to rebuild the system from scratch. Because Arun had kept a separate offline backup from the week before, he verified it on a clean computer and restored his work safely once the laptop was rebuilt. Afterward, he began testing a quick folder restore once a month.',
    ],
    highlightQuote:
      'Goblect called monthly restore tests "rehearsing the rescue before the fire."',
    understandingTitle: 'Why Backups Beat Ransomware (and Sync Is Not Enough)',
    understanding: [
      'Ransomware locks your files and demands payment — and many groups also steal copies first. Paying never guarantees you will get your files back intact.',
      'Live cloud syncing (like auto-sync folders) mirrors changes instantly: if ransomware encrypts or deletes files on your laptop, the cloud folder can sync those broken files everywhere too unless version history saves you.',
      'Follow the 3-2-1 backup habit: keep 3 copies of important files, on 2 different types of storage, with at least 1 copy disconnected offline or stored off-site with version history.',
    ],
    takeaways: [
      'Never plug an offline backup drive into a machine you suspect is infected.',
      'Cloud sync is convenience, not a complete backup — keep an unplugged/offline copy or versioned backup.',
      'Test restoring a file occasionally so you know your backup actually works before an emergency.',
    ],
    actionTitle: 'If Ransomware Locks Your Files',
    actionSteps: [
      'Disconnect the device from Wi-Fi, Ethernet, and all external drives immediately.',
      'Do not delete the ransom note or encrypted files yet — take photos of any messages for reporting.',
      'Check the legitimate No More Ransom project (nomoreransom.org) with expert help to see if a free decryptor exists.',
      'Wipe and reinstall the OS cleanly before restoring files from a verified clean backup.',
    ],
    trySafely:
      'Pick one non-sensitive folder, copy it to a separate drive or folder, and verify a file before and after copying using Goblect’s Checksum Verifier.',
    relatedTool: 'Checksum Verifier',
    relatedTools: [
      { label: 'Checksum & Diff Verifier', route: '/tools/checksum-verifier/' },
      { label: 'File & Text Encryptor', route: '/tools/file-encryptor/' },
    ],
    resources: [
      { label: 'No More Ransom: Free Decryption Tools', url: 'https://www.nomoreransom.org/decryption-tools.html' },
      { label: 'EFF: Keeping Your Data Safe', url: 'https://ssd.eff.org/module/keeping-your-data-safe' },
      { label: 'FTC: Malware Protection & Recovery', url: 'https://consumer.ftc.gov/articles/malware-how-protect-against-detect-and-remove-it' },
    ],
  },
  {
    id: '12',
    badge: 'Chapter 12 of 13',
    navTitle: 'The Quiet Observer',
    topic: 'Tracking & Privacy',
    title: 'The Quiet Observer',
    story: [
      'Mira opened a Private / Incognito browser window and proudly announced she was now completely invisible online. Goblect peered metaphorically through the window and looked unconvinced.',
      'They talked through what Incognito actually does: it stops your browser from saving local history and cookies on your own laptop once the window closes, yet websites you sign into, your internet provider, and trackers can still see traffic or recognize patterns.',
      'Goblect showed her how screen size, fonts, timezone, and installed extensions combine into a browser fingerprint. Instead of trying to vanish completely, Mira trimmed old browser extensions, shut off unnecessary camera and location permissions, and tightened tracking protection. “Invisibility was the wrong goal,” she realized. “Control is a much better one.”',
    ],
    highlightQuote:
      '“Invisibility was a poor target. Informed choice is a much better one.”',
    understandingTitle: 'What Private Browsing Hides — and What It Does Not',
    understanding: [
      'Private/Incognito mode keeps browsing history off your shared device after you close the tabs. It does not hide your IP address, stop websites from recognizing an account you log into, or block your employer/ISP from seeing which domains you visit.',
      'Websites and ad networks use cookies, tracking parameters in URLs, and browser fingerprinting (combining subtle device and browser details) to follow visits across sites.',
      'Installing dozens of random "privacy" extensions can backfire by adding security risks or making your browser fingerprint even more unique. Stick to built-in tracking protection and a minimal set of well-reviewed tools.',
    ],
    takeaways: [
      'Use Private mode to avoid leaving logins/history on shared computers — not as an anonymity shield.',
      'Audit phone and browser permissions regularly: turn off Location, Camera, and Microphone access for apps that do not need them.',
      'Keep browser extensions minimal and remove ones you no longer use.',
    ],
    actionTitle: 'How to Cut Down Unwanted Tracking Today',
    actionSteps: [
      'Open your browser privacy settings and turn on strict/standard tracking protection and block third-party cookies.',
      'Remove unused browser extensions and review mobile app permissions for Location, Contacts, and Microphone.',
      'If someone with physical access to your device may be monitoring you, seek specialist support from a safer device before altering settings.',
    ],
    trySafely:
      'Open your phone or browser Settings → Permissions to trim unnecessary access, and use Goblect’s URL Inspector and Text Privacy Inspector to strip tracking tags and redact PII before sharing text or links.',
    relatedTools: [
      { label: 'Text Privacy & PII Redactor', route: '/tools/text-privacy/' },
      { label: 'URL Inspector & Tracker Cleaner', route: '/tools/url-privacy/' },
    ],
    resources: [
      { label: 'EFF: What Is Browser Fingerprinting?', url: 'https://ssd.eff.org/module/what-fingerprinting' },
      { label: 'EFF: Surveillance Self-Defense', url: 'https://ssd.eff.org/' },
    ],
  },
  {
    id: '13',
    badge: 'Chapter 13 of 13',
    navTitle: 'When Things Go Wrong',
    topic: 'Incident Response',
    title: 'When Things Go Wrong',
    story: [
      'The final evening began with a burst of confusing alerts. Mira got an unfamiliar login warning. Arun received a message from her account asking for money. A strange browser window sat open on her laptop.',
      'For a brief moment, everything felt urgent and chaotic. Goblect asked them to pause, breathe, and separate facts from guesses. They wrote down exactly what they saw: timestamps, account names, and which device was involved.',
      'They used a separate clean phone to lock down her email first and warn friends. They disconnected the suspect laptop and got technical help. They checked her bank accounts and verified no money had moved. Once the dust settled, they updated her recovery plan.',
      'Mira smiled. “So the goal was never to become impossible to trick?”',
      '“The goal,” said Goblect, “was to stay calm enough to respond well when something goes wrong.”',
    ],
    highlightQuote:
      'Security is not perfection. It is knowing the calm next step when something unexpected happens.',
    understandingTitle: 'The Golden Rules of Incident Response',
    understanding: [
      'When an incident hits, your number one priority is stopping ongoing harm — not figuring out who to blame.',
      'Match your response to the situation: a suspicious spam email only needs reporting and deleting, whereas active malware, stolen logins, or unauthorized payments call for quick containment.',
      'Write down a simple private timeline (what happened, when, transaction IDs, account names) without ever publishing passwords, recovery codes, or personal ID numbers.',
    ],
    takeaways: [
      'Pause for 30 seconds to separate what you observed from what you fear.',
      'Always recover accounts from a separate, clean device — never from one you think is infected.',
      'Personal physical safety always comes before troubleshooting any device or account.',
    ],
    actionTitle: 'Quick Emergency Playbook',
    actionSteps: [
      'Money at risk: Call your bank/payment provider immediately via the official number on your card/app. In India, call 1930 and report at cybercrime.gov.in; in the U.S., report at reportfraud.ftc.gov.',
      'Account at risk: Lock down your primary email first from a clean device, change passwords, kick out active sessions, and review recovery emails/phones.',
      'Device at risk: Disconnect Wi-Fi/Ethernet and external drives, stop typing secrets into it, and seek trusted IT help or perform a clean reinstall.',
      'Files at risk: Restrict sharing links, keep untouched evidence privately, and restore only from verified clean backups once the device is safe.',
    ],
    trySafely:
      'Write a simple one-page emergency card (stored offline or on paper) listing your bank’s real helpline, your carrier’s number, and official account recovery links — without putting passwords or codes on it.',
    resources: [
      { label: 'India: National Cyber Crime Portal FAQ', url: 'https://cybercrime.gov.in/Webform/FAQ.aspx' },
      { label: 'FTC: What to Do If Scammed', url: 'https://consumer.ftc.gov/articles/what-do-if-you-were-scammed' },
      { label: 'Google: Compromised Account Recovery', url: 'https://support.google.com/accounts/answer/6294825?hl=en-im' },
      { label: 'U.S. Identity Theft Recovery', url: 'https://www.identitytheft.gov/' },
      { label: 'EFF: Surveillance Self-Defense', url: 'https://ssd.eff.org/' },
    ],
  },
];
