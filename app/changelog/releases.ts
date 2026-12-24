// Public changelog data for DegreeIntelligence.
// Newest first. Append future entries (v3.0.1, v3.1.0, ...) to the TOP of this array.

export type ChangelogSection = {
  title: string;
  items: string[];
};

export type Release = {
  version: string;
  name?: string;
  date: string; // human-readable, e.g. "Summer 2026"
  summary?: string;
  current?: boolean;
  sections: ChangelogSection[];
};

export const RELEASES: Release[] = [
  {
    version: "v3.2.0",
    name: "Connected apps",
    date: "Fall 2026",
    current: true,
    summary:
      "Connect Claude, ChatGPT, Grok or another AI assistant to your account, and let it check your progress or update your plans for you.",
    sections: [
      {
        title: "Connected apps",
        items: [
          "You can now connect an AI assistant to DegreeIntelligence. Ask it what you still need for your major, which courses would finish a certificate, or how a plan affects your distributionals, and it answers from the same requirement rules the app uses.",
          "If you allow it, an assistant can also make changes for you: add courses you have taken, set grades, mark a course as placed out, update your majors and certificates, and build or rearrange plans in the Simulator.",
          "Connecting is a few steps in Claude, ChatGPT, Claude Code, Cursor and similar apps. Each asks for your permission on a DegreeIntelligence page, where you choose read-only or read and write.",
          "For assistants that can't sign in through a browser, such as Grok through its API or a bot you built, you can create a personal access token that lasts 7, 30 or 90 days.",
          "Settings has a new Connected apps section: the address to paste into your assistant, step-by-step instructions for each one, every app you have connected with whether it is active and when it was last used, and a list of the changes apps have made. You can disconnect any app there at any time.",
          "Assistants can never see your friends' information or delete your account. A public guide to connecting one is at degreeint.com/connect.",
          "Grok now connects the same way Claude does: add a custom connector at grok.com with the DegreeIntelligence address and approve it, with no token to copy.",
          "A new personal access token now stays on screen until you close it, along with ready-to-paste setups that already include it. Before, it could disappear before you had a chance to copy it.",
          "Setting up Grok Bot or another bot you talk to is now one paste: create a token and copy the setup message, which already has the address and your token in it, then send it to the bot.",
          "Connected apps have a fair-use limit: 150 actions every 10 minutes per app and 1,500 a day across all of them. If an assistant reaches it, it is told how long to wait, and you can keep using DegreeIntelligence yourself as normal.",
        ],
      },
      {
        title: "Simulator",
        items: [
          "On a laptop or larger screen, the Simulator has a new Split view that shows the Canvas and Projected progress + results side by side, so you can watch your progress, GPA and distributionals update as you plan. Drag the divider between them to resize, or double-click it to reset. Your split is remembered on that device.",
          "The semester grid now fits its columns to the space it has, so it stays readable in a narrow Split pane as well as on smaller windows.",
          "Courses on the Simulator canvas that count toward one of your majors or certificates now show a small coloured dot at the start of the card: purple for a major, teal for a certificate, half and half for both. A key above the semesters explains the colours.",
          "Hover over a dot, or tap it on a phone, to see which program and which requirement the course fills. Click a requirement there to jump to it in Projected progress, where its card opens and the requirement is highlighted for a moment. In Split view this happens in the right pane without leaving the canvas.",
          "The distributionals milestone chart no longer prints a credit count like 24/36 under each year. The bars already show what is met, planned and still missing.",
        ],
      },
      {
        title: "Distributionals",
        items: [
          "The Distributionals page and the Simulator now name the exact course filling each area and skill, with the term you took it or plan to. The milestone chart shows the course on each bar.",
          "Beside any course that could count in more than one place, a menu lets you choose where it goes. Everything else is matched around your choice, you are told if it leaves a requirement short, and one click goes back to automatic. A change on either page shows on both.",
          "Matching is smarter. Each course still counts toward only one area or skill, but every match is now worked out again whenever your courses change, so a class from first year moves to another requirement if that helps a later one count. In some schedules a requirement you could have filled used to stay empty.",
          "Both pages use the same matching, and it takes your planned courses into account. Courses with an F, W or NM no longer fill an area or skill.",
        ],
      },
      {
        title: "Grades",
        items: [
          "When a semester's grades are due at Yale, DegreeIntelligence now reminds you to add yours. Re-upload your unofficial transcript from Yale Hub, or pick your grades from a short list. The reminder stays until every course from that semester has a grade.",
          "The app now moves to the next semester when Yale's grades are due, instead of on January 1 and June 1. Fall 2026 becomes Spring 2027 on January 4 at 5 p.m., and Spring 2027 is set to become Fall 2027 on May 19.",
          "Re-uploading a transcript no longer resets a course when its grade comes in. Requirements you assigned by hand, custom names and distributionals stay, and a grade you entered yourself is kept if the transcript does not show one yet.",
          "P (Pass) is now a grade, for courses graded pass/fail. It is read from your transcript, and you can pick it when you add or edit a course. A pass earns credit and stays out of your GPA.",
          "P, CR (Credit/D/Fail) and ABX are also in the Simulator's grade menu, so you can see how taking a course that way affects your projected GPA and requirements.",
          "Pass/fail courses count toward majors and certificates but not distributionals, since Yale asks for letter grades there. They still appear, marked as not counted.",
          "A course with an ABX now shows as in progress with its grade pending. Before, it counted as finished and added credit before you had taken the makeup exam. Update the grade once it is in and everything catches up.",
          "Courses Completed on My stats now includes pass/fail and Credit/D/Fail courses. Before, it counted only courses with a letter grade.",
        ],
      },
      {
        title: "Getting started",
        items: [
          "You can now add your first certificate right from My certificates: press the button, pick one, and its progress appears. Before, the button sent you to Settings to find it yourself.",
          "The screens you see before a page has anything to show, in My certificates, My stats, Distributionals and Friends, now match the rest of the app and say what each page will give you.",
          "The certificate picker shows full certificate names instead of internal codes, and notes which ones require an application.",
          "Settings, the tutorial and My certificates now describe overlap correctly: most certificates let up to two courses also count toward a major, and a few allow none.",
        ],
      },
      {
        title: "Fixes",
        items: [
          "If you switched majors or dropped a certificate, courses you had assigned to the old program no longer stay stuck there. Before, they could stop counting toward your current major and refuse to be assigned by hand, with a message that a course can count toward at most two programs.",
        ],
      },
    ],
  },
  {
    version: "v3.1.0",
    date: "Fall 2026",
    summary:
      "Yale's year-by-year distributional milestones, drawn the way the college draws them, plus a double-major overlap check that reads your whole plan.",
    sections: [
      {
        title: "Reading your progress",
        items: [
          "Distributionals now shows Yale's milestone chart as a live snapshot of your record: four stacked columns, one per year, with a bar for every credit the college expects by the end of that year. Bars fill with the colour of the area or skill that earned them, planned courses show as a lighter fill, and what is still owed stays as a grey placeholder.",
          "Each column carries the credits you need for promotion (8, 16, 26, and 36 to graduate) as its own progress bar, and a status that says whether that milestone is met, on track, at risk, or missed, with the term it is due.",
          "The chart follows the actual rules: the first two milestones count enrollment, so a course you are taking now counts, while the junior and senior ones need passing letter grades. A course taken Credit/D/Fail counts toward none of them.",
          "Under the chart, a short list spells out exactly what is left for the milestone you are working toward.",
        ],
      },
      {
        title: "Planning your year",
        items: [
          "You can now give a course you are taking this term a projected grade in the Simulator, so your projected GPA reflects how the current semester might turn out. The projected grade stays with your saved plan until your real grade arrives.",
          "The same milestone snapshot lives in the Simulator's projected results, so you can see which year each planned course closes out and whether a plan leaves a milestone at risk.",
          "If you have two majors, the Simulator now counts every course that serves both, including the ones only on your canvas, against Yale's limit of two shared credits. A meter shows where you stand, opens to list each shared course and the requirement it fills in each major, and lets you mark a course as a prerequisite so it does not count.",
          "A planned course carrying two distributional tags now counts toward one requirement, the same way a completed course does, and half-credit planned courses count as half a credit.",
        ],
      },
      {
        title: "Fixes",
        items: [
          "Unskipping or removing a course from inside a requirement window on My major now updates the window right away, instead of waiting for a page refresh.",
          "The credits total on My courses and My stats now adds up every course you have completed in every term, summer included. Courses taken Credit/D/Fail or without a letter grade used to be left out.",
          "Global Affairs now lists its language requirement: one course tagged L4 or L5 in a modern language. Your own language courses fill it in automatically, it does not count toward the 14 courses, and you can fulfill it manually if you placed beyond L4.",
          "The distributional milestone chart now shows running totals. Each year's column includes everything you have completed or planned by then, with credit beyond that year's checkpoint stacked above a line, so a second humanities course no longer seems to disappear. In-progress, planned, and not-yet-planned bars now look different from each other. Following Yale's chart, a Credit/D/Fail course no longer counts toward any year's milestone.",
          "Every course in a Simulator semester now shows how many credits it is worth.",
          "A distributional you have planned for later, such as a second humanities course in your last semester, now counts toward graduation instead of showing as not planned. The milestone chart now uses three clear states: solid bars are met, striped bars are planned, and red outlines are missing. Each year shows only the minimum Yale asks for by then.",
          "The Distributionals page now reads your main Simulator plan, so it agrees with the Simulator about what is planned and what is still missing. In the Simulator, each distributional bar shows credit you have and credit you have planned separately.",
          "On the Distributionals page in Manual mode, a course you can move between requirements now shows its name next to the requirement picker, so you can tell which course you are moving.",
          "If your secondary school taught primarily in a language other than English, you can now say so in the Language section of the Distributionals page. ENGL 120 then counts toward your language requirement instead of WR, on the Distributionals page and in the Simulator.",
          "Courses taken Credit/D/Fail no longer count toward your distributional requirements, following Yale's rules. They still appear, marked as not counting. When a Credit/D/Fail course fills a requirement in your major, it now carries a note to check your major's rules, since many majors do not accept them.",
          "Projected grades you set in the Simulator on a course you are taking now are saved with your plan. Before, Save sometimes did not appear after the edit, and for some transcripts the grade reset to In Progress when you saved or reopened the plan.",
          "In the Simulator's GPA timeline, a semester with no grades yet now shows N/A instead of repeating your previous GPA.",
        ],
      },
    ],
  },
  {
    version: "v3.0.1",
    date: "Summer 2026",
    current: false,
    summary:
      "A quieter front door, a transcript import that no longer does the same work twice, and clearer numbers where you read your progress.",
    sections: [
      {
        title: "Setting up your account",
        items: [
          "The first screen you see in My courses, with the YHub import steps, now matches the rest of v3 as well.",
          "The setup you go through when you first sign in has been rebuilt to look like the rest of v3. Same typography, same calm dark canvas, same buttons as the homepage, instead of the four differently coloured panels it used to open with.",
          "Setup now tells you where you are: a short label at the top of the window and a thin line that fills as you answer, in place of the row of numbered circles.",
          "Choosing your graduation year is now a row of years you tap, and it tells you which class that makes you, rather than a drop-down list.",
          "The tip cards in setup, and everywhere else in the app, no longer show up as a bright white box in dark mode.",
          "The major and certificate pickers match the surfaces around them now, in both light and dark mode.",
          "The \"what's new\" window you see after an update, and the guided tour, now look like the rest of v3 too.",
          "The guided tour's Simulator steps used to be hidden behind the Simulator's own welcome dialog if you had not saved a plan yet. The tour now shows you the real board, and points at an actual semester when it explains dragging courses around.",
          "The tour explains why you would skip a requirement (you placed out of it in high school, or worked it out with your DUS), and nudges you to click into a requirement from the heat map.",
        ],
      },
      {
        title: "Planning your year",
        items: [
          "Courses you place in Fall 2026 or Spring 2027 now show when they meet, straight from Yale Course Search, so you can see at a glance whether a plan fits in a week.",
          "If two courses in the same semester meet at the same time, the Simulator flags the semester and marks both courses, so you find out while planning rather than at registration.",
          "Yale has only published meeting times for the coming year, so those are the only ones shown as fact. For later semesters, a course shows the slot it held in 2026-27 as a projection, marked with a wavy equals sign, and overlaps there are flagged as possible conflicts. Looking back at past years, about two courses in three keep the same slot, so treat projected times as a guide and double-check once Yale publishes the term.",
          "A course with no published time says so explicitly rather than showing nothing: HTBA when the registrar has not set a time, or a short note when Course Search lists no section for it.",
          "The course lookup window shows each course's meeting time next to the semester it is offered in.",
        ],
      },
      {
        title: "Reading your progress",
        items: [
          "A saved plan in the Simulator now always shows the courses on your transcript. If you saved a plan last spring and have since added grades or new courses, the locked past semesters fill in with everything you actually took, and the grid runs through the current term.",
          "When a semester has ended but its courses are still marked in progress, My Courses now says so and offers the two ways to update them: re-upload your transcript to bring in the grades, or edit each course to add its grade.",
          "You can now rename a saved plan: each row in the plans window has a \"...\" menu with Rename. Type the new name, press Enter, done.",
          "A major or certificate that your plan fully completes now shows its ring and bar in green in the projected results, so a finished program reads as finished at a glance.",
          "When an edit to your plan tips a major or certificate over the 100% line, or drops it back under, the Simulator says so: a toast at the moment it happens, and a small notice next to the Projected progress heading you can click through and dismiss.",
          "The Simulator's projected results now follow your plan exactly. If you take a course you're currently enrolled in off the canvas, to simulate dropping it or pushing it to a later term, the requirement it was counting toward stops showing as satisfied. A plan copies in your courses when you create it, and from then on what you see projected is what is on the canvas.",
          "Courses in the current semester now show under \"In Progress\" in the projected results instead of being counted as already satisfied. Drag one to a future term and it moves to \"Planned\"; the numbers follow.",
          "You can now duplicate a saved plan from the plans window. The copy is named \"Copy of\" the original, so branching a what-if off a plan you like no longer means rebuilding it.",
          "The Simulator's Save button now shows the keyboard shortcut on it (⌘S on a Mac, Ctrl+S elsewhere), so you can save a plan without reaching for the mouse.",
          "The Simulator's second tab is now called \"Projected progress + results\", which is what it actually shows: your plan's progress, GPA timeline, and distributional tally.",
          "The \"New\" announcement bar on the Simulator is readable in dark mode again. It was showing its light-mode colours on a dark page.",
          "The Simulator's Help panel describes the simulator you're actually using: building on the Canvas, the Grades and Distributionals editors, the results view, and saving plans.",
          "The progress rings in the Simulator now show their percentage. The ring already tracked your plan; you just had to read the number from the text beside it.",
          "The second GPA on each row of the Simulator's timeline now says \"overall\". Two numbers sat side by side with nothing telling you one was the term and the other your running cumulative GPA.",
          "The Simulator points out that you can now plan grades and distributionals, not just courses. Turn on the Grades and Distributionals editors and the Progress tab shows your projected GPA and distributional tally.",
        ],
      },
      {
        title: "Friends",
        items: [
          "You get notified about friend activity now. A bell in the header opens a notification center listing who sent you a friend request and who accepted yours, and an unread count sits as a small bubble on the bell and next to Friends in the sidebar. Rejections stay silent, as they should.",
          "A friend's profile now shows \"Credits taken\" and counts only courses they actually took. Skipped requirements still show under completed courses, but they no longer inflate the credit number.",
          "Your page is now visible only to friends you have actually accepted. It always said that, and grades were never part of it, but the courses on your page could previously be read by any signed-in Yale student rather than just your friends. Search still works the same way: it finds people by name, major, and year, and nothing more.",
          "The Friends tab has been rebuilt. Turning it on used to mean scrolling past a big preview of a page you did not have yet to find the button; now the button is right at the top, with a plain description of what friends can see and what they never can. The example page is still there if you want it, one click away.",
          "Inside the tab: your counts are one line instead of three coloured boxes, incoming and outgoing requests are one list instead of two panels, and \"Add friend\" sits in the header where you would look for it.",
          "Your public page is a setting again, not the whole tab. Instead of a full copy of the page rendered inline, you get a short summary of what friends can see, and \"View public page\" opens the real thing.",
          "The distributional badges on a shared page no longer look washed out, and they match the colour of the bar underneath them.",
        ],
      },
      {
        title: "Elsewhere in the app",
        items: [
          "You can edit a course on My courses now. Every card has a pencil next to the trash can, and it opens a window where the code, name, grade, semester, year, and credits are all yours to change. Fixing a typo or a wrong grade no longer means deleting the course and adding it again.",
          "Editing and deleting also work from inside a course's full view: open a class and the same Edit and Delete buttons are at the bottom of the window.",
          "Each semester on My courses now shows its credit total next to the course count, in the header and in the semester list on the left.",
          "My courses on a phone scrolls as one page now. Your course list used to be squeezed into a little window under the stats and filters; those now scroll away with the page, so the courses get the room.",
          "The edit window's grade, semester, year, and credits pickers use the app's own dropdown now instead of your operating system's menu.",
          "ABX is available as a grade, at the end of the list, for a postponed final exam. It stays out of your GPA like Credit/D/Fail.",
          "A course you enter with your own code keeps the name you typed for it. It used to show up as just the code.",
          "In the Simulator, courses you are taking right now are no longer stuck. You can drag them to another semester or take them out of a plan, the same as a course you have only planned. Finished courses stay put, because those are history.",
          "Drop a course onto the semester you are in right now and it is marked in progress automatically, so the plan matches what you are actually taking.",
          "The bar on My Major shows in-progress credits as a striped, lighter section, so you can see where the completed part ends. The two shades of purple were too close to tell apart.",
          "The dialogs across the app (updating your transcript, the Simulator welcome, confirmations) now share one look, matching the rest of v3.",
          "The public profile page has proper loading states instead of the words \"Loading profile...\", and its sign-in and not-friends screens follow your light or dark mode.",
          "The \"Manual fulfill\" and \"Skip\" explainer on My Major and My Certificates has been rebuilt in the v3 window: same typography as the rest of the app, the two actions numbered rather than bulleted, and no more blue and teal panels.",
          "Settings has no Done button any more. It read as the thing that saved the panel, when everything except your majors, certificates, and graduation year already saves as you change it. Close Settings the way you close anything else: the X, Escape, or a click outside.",
          "The unsaved-changes notice in Settings is much harder to miss, and it says what is at stake.",
          "Closing Settings with unsaved majors, certificates, or graduation year now asks first, and offers to save and close. Only the outside click used to ask; the X, Done, and Escape threw the edit away without a word.",
          "The filters on My courses are ours now. Status, semester, and sort used to open your operating system's own menu, complete with its blue highlight; they open a menu that matches the app, and the bar they sit in matches the page around it.",
          "The \"Fulfill manually\" picker matches the rest of the app now, and the course you pick is marked with a check rather than a coloured edge.",
          "The film on the homepage is the real v3 demo and tutorial now, and it plays with its controls visible instead of fading out at the bottom.",
          "Signing in goes straight to the loading screen. The homepage used to flash back for a moment after you picked your Yale account, which looked like the log-in had failed.",
          "Marking a requirement option as skipped now works even if you had already removed that course from the requirement. It quietly did nothing before.",
          "The switcher above your major and certificate progress lost its bright blue and teal buttons for the black-and-white ones the rest of v3 uses.",
          "The tip cards on My Major and My Certificates are set in the same typeface as the rest of the interface, on the same quiet surface as the help bar above them, instead of a rainbow-edged box in the page's serif.",
          "You can mute the app's sound effects. Settings has a switch for the little pop you hear when you change tabs or drop a course; it is on by default and remembered on the device you set it on.",
          "The sidebar links to our source code, next to Terms and the coffee link.",
          "The \"2030 can use!\" chips in the sidebar now disappear once you have opened that tab, one tab at a time, instead of following you around. They also stopped overflowing their button.",
          "Dragging your transcript onto the upload box now lights the box up, so you can see where the file is going to land. The upload box also follows light mode instead of always being dark.",
          "The switcher above your major and certificate progress shows up as soon as you have one of them, with a button to add another (up to Yale's limit of two majors and three certificates) that takes you straight to the right place in Settings.",
          "\"My certificate(s)\" now says \"My certificate\" or \"My certificates\", depending on how many you have.",
          "Class of 2030 students are labeled \"First-year\" now instead of \"Freshman\", everywhere the class year shows.",
          "The help bars on My Major and My Certificates lost their spinning rainbow border. Same help, less circus.",
          "The Terms and Mission pages have been rebuilt to match the rest of the site, and they follow your light or dark mode now instead of always being dark.",
          "The Terms page no longer says we send your data to a model for \"intelligent feedback features\". That stopped being true when the AI advisor was removed; parsing your transcript is the only thing that reaches a model.",
        ],
      },
      {
        title: "Look and feel",
        items: [
          "The homepage now says 1 in 5 Yale students use DegreeIntelligence, in the line above the launch film and in the founder's note further down the page.",
          "The homepage's mission section now tells the real story of how DegreeIntelligence started, and the invitation to help build it is an actual invitation: open a pull request, or email to join the team.",
          "The Yale Daily News banner at the top of the homepage is Yale blue now, so it reads as the news it is.",
          "The GPA chart on the homepage had a legend nobody could read in dark mode. It was being drawn in black.",
          "The homepage navigation bar now stays at the top of the screen as you scroll, and picks up a soft shadow once it is floating over the page. It was meant to do this all along, but it had been scrolling away with everything else.",
          "The main buttons no longer show a hard-edged rectangle pulsing inside them when you hover. The glow behind the label is a soft halo now, the way it was meant to look.",
          "\"Yale\" in the homepage headline is lit in Yale blue, with a highlight that runs through it, and \"open source\" is set heavier so the two things the page is actually about stand out.",
          "The cards floating around the homepage headline are smaller and quieter, and they no longer say the same thing twice. One of the two distributional cards is now a planned semester out of the Simulator, marked PROJECTED, showing courses, their distributionals, and the GPA that plan would give you. There are new cards for certificate progress and for the double-major conflict manager. They now sit beside the headline rather than drifting over it, and they only appear on windows wide enough to have room for them.",
          "New buttons on the homepage. The flat pink-and-purple log-in button is gone, replaced by a calmer black one with a soft pink shine that travels around the edge. Every main button on the page now uses the same treatment, so they read as one family instead of three, and they look right in both light and dark mode.",
          "The headline fits properly on a phone. It used to break in the middle of \"Yale degree\"; now it sits on two clean lines and scales itself to your screen.",
          "The log-in buttons just say \"Log in with @yale.edu email\".",
          "If you prefer less motion on screen, the shine stays still. We follow your system's reduce-motion setting.",
          "A quiet night sky behind the homepage headline. Stars drift and twinkle, and the whole field leans toward your cursor. It holds still if your system asks for reduced motion.",
          "DegreeIntelligence is open source. The homepage says so, and a link under the main buttons takes you straight to the code.",
          "The tip bars on My Major and My Certificates no longer look cut off at their left and right edges.",
          "Buttons that sit next to each other are now the same size, and the in-page buttons are no longer undersized.",
          "The Stats preview is wider. Its charts were being squeezed into the narrow half of the page, so the widgets had less room than the text beside them.",
          "The grade-distribution chart's legend is readable in dark mode. It was being drawn in the light-mode grey on a dark background.",
        ],
      },
      {
        title: "Transcript import",
        items: [
          "Uploading a transcript no longer reads it twice. Adding, removing, and re-adding a file could kick off the same import several times over; now it runs once.",
          "Re-importing the same transcript is instant. We remember what we read from a file you have already uploaded, so bringing it in again is immediate instead of a fresh parse.",
          "Clearer errors when a file is not a transcript. If we cannot find any Yale course codes in it, we say so straight away and point you at your YHub unofficial transcript, instead of failing further along.",
        ],
      },
    ],
  },
  {
    version: "v3.0.0",
    name: "The big release",
    date: "Summer 2026",
    summary:
      "Our largest update yet, and the public launch of DegreeIntelligence 3. Faster planning, clearer numbers, a friend page worth sharing, tighter privacy, emptier states that actually tell you what to do next, and a cleaned-up codebase so we can keep shipping safely.",
    sections: [
      {
        title: "Move faster",
        items: [
          "A global command palette. Press Cmd+K from anywhere to search every course, requirement, major, and friend, then jump straight to it.",
          "Faster loads across the board. We code-split the heavy views and cut artificial delays, so the app opens and switches tabs noticeably quicker.",
          "Loading skeletons throughout. Instead of blank screens, you now see the shape of your data while it streams in.",
        ],
      },
      {
        title: "Plan with confidence",
        items: [
          "A much better course Simulator. A cleaner semester layout, a live stat header, and a default-plan system that auto-loads where you left off, plus unsaved-change warnings so you don’t lose work.",
          "Better My Major(s) with a double-major conflict manager that flags shared courses, overlaps, and prerequisite conflicts across both majors.",
          "A Board and Heat map view of your requirements, so you can read your whole degree at a glance or zoom into a single track.",
          "A full Yale College catalog (Fall 2023 → Spring 2027): 6,500+ courses, 3→4 digit renumbers, EENG→ECE aliases, and Fall 2026 / Spring 2027 flags for the Simulator.",
          "The Simulator is now two tabs instead of one long page. Canvas is where you build the plan (the semester grid, the course pool, saving and loading), and Progress is where you read what it adds up to: your requirement cards, your GPA timeline, and your distributionals. It remembers which tab you were last on.",
          "One plan control instead of two. The Simulator's toolbar now shows a single plan button that tells you which plan you are on, whether it has unsaved work, and opens a redesigned plan manager where you can switch plans, pick a default, rename by saving over one, or delete. It sits beside the Canvas / Progress tabs on both, since the Progress numbers follow whichever plan is loaded.",
          "Saving a plan is now one click. The Simulator's toolbar puts your plan on top, where it belongs, with the Canvas / Progress tabs underneath it, and the moment you change something a Save button appears next to the plan name. Click it (or press Cmd+S) and your work goes straight back into the plan you are on, with no dialog to fill in. If you have not named a plan yet, it still asks you for a name first.",
          "Save, Clear canvas, and Help moved down to the canvas itself, right above your semester grid, as small quiet buttons instead of big pills in the toolbar.",
          "A calmer Canvas that is easier to drag on. The quick-add course pool is gone from the top of the grid, and the grade and distributional editors on each course card are now off until you turn them on with the Grades and Distributionals buttons. Course cards stay one line tall by default, so dragging between semesters is much easier. Add still works from any semester, and the editors remember whichever way you saved a plan.",
          "Distributionals fill themselves in. Turn the Distributionals editor on and a course you have planned starts with the tags Yale lists for it already selected, so you only change the ones you disagree with. Anything you set yourself always wins.",
          "Those tags now come from Yale's own course listings. We checked every course in the catalog against the Yale College Programs of Study bulletin, going back through four years of editions to find courses that are no longer offered, and they agree on more than 98 percent of the courses that carry tags. Where the bulletin proved a course had tags we were missing, we added them.",
          "The courses you are taking right now count everywhere they should. \"+ In Progress\" on My Major and My Certificates, your in-progress credits, and the Simulator all pick them up, whether the course came from your transcript or you added it by hand.",
          "Planned courses in the Simulator's Progress tab now say when they are coming. Open a major or certificate card and each planned course pill shows the semester your plan schedules it for (for example, planned · Fall '26), so you can read what fills a requirement and when without flipping back to the Canvas.",
        ],
      },
      {
        title: "Certificates, finally",
        items: [
          "Track any of Yale's 42 certificates alongside your majors, with a dedicated My Certificates view and full Simulator support.",
          "A per-certificate rules engine that knows each program's real policy. Most certificates let up to two courses double-count with a major, Data Science and Programming allow none, and Quantum only shares courses at the 3000 level and above.",
          "Honest conflict handling. Courses your major already counts are grayed out with the reason, an overlap meter shows how much sharing each certificate allows, and a certificate Yale will not award to your major carries a clear warning.",
          "Certificate math you can trust: a course that breaks a rule drops out of that certificate's progress automatically, and your major always keeps its credit.",
          "The certificate board and its numbers now say the same thing. A course your major already claims no longer shows as in progress on a certificate it cannot count toward.",
          "Suggested prerequisites now say so. A certificate requirement that asks for zero credits (like Data Science's suggested intro course) no longer appears as Completed before you have taken anything. It stays in Remaining with a small suggested tag until a course actually satisfies it.",
        ],
      },
      {
        title: "Understand your degree",
        items: [
          "More and better academic Stats: GPA trends, credits, and grade distribution that stay legible in light and dark, including F grades that were previously skipped by mistake.",
          "Distributional-requirement tracking that counts real credits, clearer progress cards, and a course can only sit at one language level.",
          "Your distributionals fill themselves in. Every course you have taken, added, or planned now starts with the tags Yale publishes for it, so the Distributionals tab shows real progress even if you have never tagged a single course. Your transcript still wins where it lists them, and anything you set by hand always wins over both. Change one tag and the rest stay put.",
          "Clearer empty states: Stats, Friends, and Distributionals invite you to upload a transcript instead of sitting greyed out.",
          "The language requirement is now tracked one language at a time. Picking up a new language at L1 for fun no longer undoes a sequence you already finished in another one, so a completed French track stays complete and your public page shows the level you actually reached. When you have courses in more than one language, the card lets you switch between them and says when a second language is extra rather than owed.",
          "The distributional breakdown chart's legend is readable in dark mode again.",
        ],
      },
      {
        title: "Friends you can actually use",
        items: [
          "A rebuilt public friend page: who they are, simple stats (no grades), distributional progress, and courses by semester, built for checking out your froco.",
          "The Friends tab always shows a live preview of your public page, plus Copy link, Open my page, and Customize what friends see.",
          "Before you enable Friends, you see a demo of what the page looks like and exactly what’s shared. Grades and GPA are never shared.",
        ],
      },
      {
        title: "Safer and more honest",
        items: [
          "Transcript upload only works when you’re signed in, with basic spam protection.",
          "Friend connections go through the server, so nobody can fake a friendship to peek at your courses.",
          "No AI advisor and no chatbot. DegreeIntelligence answers you from Yale's own requirement rules, not from a model that might guess, and nothing you enter is sent to one.",
          "Deleting your account also clears everything left over from the AI features we removed, including any API key or access token you had connected.",
          "Honest copy: login says Yale Google (not CAS), and we no longer claim your transcript is processed only on your device.",
          "Clearer disclaimers everywhere: you voluntarily share courses and grades (upload or manual), those records are stored on our servers for your account, we are not affiliated with Yale, and DegreeIntelligence is free forever. We will never charge a dime.",
          "Tighter account security for v3: APIs only accept @yale.edu sessions, and your private profile is readable only by you.",
        ],
      },
      {
        title: "A more refined feel",
        items: [
          "Light mode. A full, carefully tuned light theme that matches the dark one, with a system-default option.",
          "A guided in-app tutorial that walks new students through uploading a transcript and reading their plan.",
          "An overall UI and UX polish: a collapsible sidebar, smoother transitions, and a more consistent look everywhere.",
          "A warmer Class of 2030 frosh welcome on My Courses: you do not need grades to start using DegreeIntelligence and upload your transcript, plus a one-click path into the Simulator and step-by-step YHub instructions so you can import in-progress courses after registration.",
          "Light-mode polish on onboarding and My Major: YHub import step numbers stay readable, and the tips card keeps a full border instead of looking clipped above the progress bar.",
          "Save, Confirm, Disable, and other primary modal buttons stay visible in light mode instead of disappearing into white backgrounds, including Settings Save.",
          "Landing hero: the 1-in-6 social proof sits above the launch film, Class of 2030 welcome lives in the v3 pill (no stars), and the hero is slightly tighter so it fits the viewport.",
        ],
      },
      {
        title: "Built to keep improving",
        items: [
          "We’re cleaning up the codebase as part of v3, splitting huge screens and the main dashboard into smaller modules.",
          "That work is already underway so future development stays easy, safer, and faster without breaking what you rely on.",
        ],
      },
    ],
  },
  {
    version: "v2",
    name: "A major update",
    date: "February 2026",
    summary:
      "A wave of refinements built on everything we learned from launch. We tightened the planning flow, made the social side feel real, and fixed the rough edges students kept running into.",
    sections: [
      {
        title: "Planning",
        items: [
          "A reworked Simulator with credit counts, in-line progress, and smarter plan-saving so your work sticks between sessions.",
          "Manual course entry that handles classes outside our catalog, including planned future courses.",
          "Clearer credit warnings and a calmer save flow that stops you from losing changes.",
        ],
      },
      {
        title: "Friends and sharing",
        items: [
          "A rebuilt Friends tab with a cleaner welcome flow and a clearer way to see who is and is not connected.",
          "Better permissions and disclaimers, so it is obvious what you are sharing before you share it.",
        ],
      },
      {
        title: "Polish and fixes",
        items: [
          "A new login flow and a smoother first-run experience for new students.",
          "A genuinely good mobile view, so the whole app holds up on a phone.",
          "Catalog and accuracy fixes: corrected course codes, fractional-credit tracking, and semester availability indicators.",
        ],
      },
    ],
  },
  {
    version: "v1",
    name: "The original launch",
    date: "Fall 2025",
    summary:
      "Where it started. DegreeIntelligence launched as the first clean, free place to see your whole Yale degree in one view. Built by two students after one too many long planning sessions.",
    sections: [
      {
        title: "The core",
        items: [
          "Sign in with Yale Google and have your transcript parsed automatically into a live view of your courses.",
          "A requirements engine that tracks every major and concentration, including partially fulfilled credit totals.",
          "Skip and unskip courses, handle duplicates cleanly, and keep your transcript dashboard accurate.",
        ],
      },
      {
        title: "Insight and progress",
        items: [
          "An academic stats page with cumulative GPA charts, credit counts, and a grid of major progress.",
          "A distributionals section to track Yale's distributional requirements alongside your major.",
          "Course detail modals so every requirement, code, and credit count is one click away.",
        ],
      },
      {
        title: "Early social and craft",
        items: [
          "An initial Friends tab to start comparing progress with classmates.",
          "The first Simulator: drag courses into future semesters and watch your plan take shape.",
          "A neumorphic, carefully designed interface and the welcome flow that made it feel like a real product on day one.",
        ],
      },
    ],
  },
];
