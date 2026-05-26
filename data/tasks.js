// Task data distilled from the unit goals, dialogue situations, and phrase patterns
// in Gareth King's "Colloquial English 1". The data intentionally stores short
// learning cues rather than book dialogue text.
const tasks = [
  {
    id: 'u01-greet-new-person', unit: 1, level: 'A1', title: 'Greet a new person',
    source: 'Unit 1: Pleased to meet you — greetings and introductions',
    sample: 'A first meeting at work or a party. Say hello, give your name, and sound relaxed.',
    chunks: ['Hi, I’m ...', 'Nice to meet you.', 'Pleased to meet you.'],
    languagePoints: ['short forms: I’m / name’s', 'friendly falling tone on meet you']
  },
  {
    id: 'u01-ask-name', unit: 1, level: 'A1', title: 'Politely ask someone’s name',
    source: 'Unit 1: asking names',
    sample: 'You have met someone before but cannot remember their name.',
    chunks: ['Sorry, I didn’t catch your name.', 'What’s your name again?', 'I’m terrible with names.'],
    languagePoints: ['softeners: sorry / again', 'avoid blunt “Who are you?”']
  },
  {
    id: 'u01-introduce-two-people', unit: 1, level: 'A1', title: 'Introduce two people',
    source: 'Unit 1: introducing someone to someone else',
    sample: 'Two people near you do not know each other, and you need to connect them quickly.',
    chunks: ['Do you know ...?', 'This is ...', 'You two should meet.'],
    languagePoints: ['this is + name', 'indirect question to reduce awkwardness']
  },
  {
    id: 'u01-identify-person', unit: 1, level: 'A1', title: 'Identify someone in a room',
    source: 'Unit 1: identifying people',
    sample: 'Someone asks which person is the manager, guest, or colleague.',
    chunks: ['That’s him over there.', 'She’s by the window.', 'The one in the blue jacket.'],
    languagePoints: ['object pronouns: him/her/them', 'location phrases: by / over there']
  },
  {
    id: 'u01-check-identity', unit: 1, level: 'A1', title: 'Check you have the right person',
    source: 'Unit 1: question tags',
    sample: 'You think you recognize someone but want to confirm gently.',
    chunks: ['You’re ..., aren’t you?', 'Sorry, are you ...?', 'I think we spoke earlier.'],
    languagePoints: ['question tags', 'rising tone for checking']
  },
  {
    id: 'u01-goodbye', unit: 1, level: 'A1', title: 'End a short conversation',
    source: 'Unit 1: greetings and goodbyes',
    sample: 'You need to leave a casual conversation without sounding rude.',
    chunks: ['Anyway, I should get going.', 'Great talking to you.', 'See you around.'],
    languagePoints: ['anyway as an exit signal', 'warm closing phrases']
  },
  {
    id: 'u02-origin', unit: 2, level: 'A1', title: 'Ask where someone is from',
    source: 'Unit 2: Where are you from?',
    sample: 'You are chatting with someone new and want to ask about background naturally.',
    chunks: ['Where are you from originally?', 'Are you from around here?', 'How long have you been here?'],
    languagePoints: ['wh-questions', 'softener: originally']
  },
  {
    id: 'u02-regular-routine', unit: 2, level: 'A1', title: 'Ask about someone’s routine',
    source: 'Unit 2: regular or repeated actions',
    sample: 'You want to know what someone usually does on weekdays or weekends.',
    chunks: ['What do you usually do ...?', 'Do you ever ...?', 'I normally ...'],
    languagePoints: ['present simple', 'frequency adverbs']
  },
  {
    id: 'u02-possession', unit: 2, level: 'A1', title: 'Say something belongs to someone',
    source: 'Unit 2: possession',
    sample: 'There is a phone, bag, or drink left on a table and you know whose it is.',
    chunks: ['I think that’s mine.', 'Is this yours?', 'That one’s hers.'],
    languagePoints: ['possessive pronouns: mine/yours/hers', 'checking ownership']
  },
  {
    id: 'u02-basic-info', unit: 2, level: 'A1', title: 'Find out basic information',
    source: 'Unit 2: question words',
    sample: 'You need one specific fact: who, where, when, why, or how.',
    chunks: ['Who should I ask?', 'Where exactly is it?', 'How does it work?'],
    languagePoints: ['wh-words', 'exactly to narrow the answer']
  },
  {
    id: 'u03-ask-location', unit: 3, level: 'A1', title: 'Ask where something is',
    source: 'Unit 3: Could you tell me where the bank is?',
    sample: 'You cannot find an office, restroom, entrance, or machine.',
    chunks: ['Excuse me, where’s ...?', 'Do you know where ... is?', 'I’m looking for ...'],
    languagePoints: ['indirect question word order', 'looking for']
  },
  {
    id: 'u03-ask-directions', unit: 3, level: 'A1', title: 'Ask for directions in town',
    source: 'Unit 3: asking the way',
    sample: 'You are outside and need a quick route to a place nearby.',
    chunks: ['Could you tell me how to get to ...?', 'Is it far from here?', 'Which way is ...?'],
    languagePoints: ['how to get to', 'polite request with could']
  },
  {
    id: 'u03-give-directions', unit: 3, level: 'A1', title: 'Give simple directions',
    source: 'Unit 3: instructions and directions',
    sample: 'A visitor asks how to reach a meeting room, shop, or platform.',
    chunks: ['Go straight on.', 'Turn left at ...', 'It’s just past ...'],
    languagePoints: ['imperatives for directions', 'landmarks']
  },
  {
    id: 'u03-dont-do-that', unit: 3, level: 'A1', title: 'Tell someone not to do something',
    source: 'Unit 3: negative instructions',
    sample: 'Someone is about to push the wrong button, enter the wrong room, or touch something hot.',
    chunks: ['Don’t touch that.', 'Actually, don’t go in there.', 'Wait—use this one instead.'],
    languagePoints: ['negative imperatives', 'actually as a soft correction']
  },
  {
    id: 'u03-explain-now', unit: 3, level: 'A2', title: 'Explain what is happening now',
    source: 'Unit 3: present continuous',
    sample: 'You need to explain a delay or current situation while it is unfolding.',
    chunks: ['I’m just checking it now.', 'They’re fixing it.', 'We’re waiting for ...'],
    languagePoints: ['present continuous', 'just as a softener']
  },
  {
    id: 'u04-shop-availability', unit: 4, level: 'A1', title: 'Ask if a shop has something',
    source: 'Unit 4: shopping for everyday items',
    sample: 'You are in a shop and need an item but cannot see it.',
    chunks: ['Have you got any ...?', 'Do you have ...?', 'I’m looking for ...'],
    languagePoints: ['countable/uncountable nouns', 'any in questions']
  },
  {
    id: 'u04-ask-price', unit: 4, level: 'A1', title: 'Ask the price',
    source: 'Unit 4: money and prices',
    sample: 'The price label is missing or confusing.',
    chunks: ['How much is this?', 'How much are these?', 'Is that the total?'],
    languagePoints: ['singular/plural price questions', 'this/these']
  },
  {
    id: 'u04-say-want', unit: 4, level: 'A1', title: 'Say what you want in a shop',
    source: 'Unit 4: wanting and not wanting',
    sample: 'You need to order or buy something quickly.',
    chunks: ['I’d like ..., please.', 'Can I have ...?', 'I’ll take this one.'],
    languagePoints: ['I’d like for polite requests', 'one as a substitute noun']
  },
  {
    id: 'u04-refuse-item', unit: 4, level: 'A1', title: 'Say you don’t want something',
    source: 'Unit 4: shopping choices',
    sample: 'A cashier offers a bag, receipt, or extra item you do not need.',
    chunks: ['No thanks, I’m fine.', 'I don’t need a bag, thanks.', 'Just this, please.'],
    languagePoints: ['no thanks as polite refusal', 'just to limit the order']
  },
  {
    id: 'u05-suggest-plan', unit: 5, level: 'A2', title: 'Make a suggestion',
    source: 'Unit 5: What shall we do today?',
    sample: 'You and a friend cannot decide what to do next.',
    chunks: ['Shall we ...?', 'Why don’t we ...?', 'How about ...?'],
    languagePoints: ['suggestion frames', 'gerund after how about']
  },
  {
    id: 'u05-accept-suggestion', unit: 5, level: 'A2', title: 'Accept a suggestion warmly',
    source: 'Unit 5: accepting suggestions',
    sample: 'Someone suggests a plan and you want to agree without sounding flat.',
    chunks: ['That sounds good.', 'Great idea.', 'Yeah, let’s do that.'],
    languagePoints: ['chunked agreement', 'let’s + base verb']
  },
  {
    id: 'u05-decline-suggestion', unit: 5, level: 'A2', title: 'Decline a suggestion politely',
    source: 'Unit 5: declining suggestions',
    sample: 'You do not like someone’s plan but want to keep the mood friendly.',
    chunks: ['I’m not sure about that.', 'Could we do ... instead?', 'Maybe not today.'],
    languagePoints: ['soft disagreement', 'instead for alternatives']
  },
  {
    id: 'u05-likes', unit: 5, level: 'A2', title: 'Talk about likes and dislikes',
    source: 'Unit 5: likes and dislikes',
    sample: 'You are choosing food, music, movies, or weekend activities.',
    chunks: ['I’m really into ...', 'I’m not a big fan of ...', 'I quite like ...'],
    languagePoints: ['graded preference', 'natural chunks over “I like very much”']
  },
  {
    id: 'u05-offer', unit: 5, level: 'A2', title: 'Offer someone something',
    source: 'Unit 5: offers',
    sample: 'A guest or colleague may need a drink, seat, charger, or help.',
    chunks: ['Would you like ...?', 'Do you want me to ...?', 'I can ... if you like.'],
    languagePoints: ['would like', 'offer + if you like']
  },
  {
    id: 'u05-choose-between', unit: 5, level: 'A2', title: 'Choose between two options',
    source: 'Unit 5: choosing between things',
    sample: 'You must choose between two times, places, products, or routes.',
    chunks: ['I’d rather go with ...', 'This one works better.', 'Either is fine, but ...'],
    languagePoints: ['would rather', 'either for two options']
  },
  {
    id: 'u06-phone-ask-speak', unit: 6, level: 'A2', title: 'Ask to speak to someone on the phone',
    source: 'Unit 6: telephone English',
    sample: 'You call an office and need to reach a named person.',
    chunks: ['Hello, could I speak to ...?', 'Is ... there, please?', 'It’s ... calling.'],
    languagePoints: ['phone opening', 'It’s + name calling']
  },
  {
    id: 'u06-leave-message', unit: 6, level: 'A2', title: 'Leave a short phone message',
    source: 'Unit 6: phone messages',
    sample: 'The person is unavailable, and you must leave one clear message.',
    chunks: ['Could you ask her to call me back?', 'My number is ...', 'It’s about ...'],
    languagePoints: ['ask someone to do something', 'clear callback request']
  },
  {
    id: 'u06-permission', unit: 6, level: 'A2', title: 'Ask permission',
    source: 'Unit 6: permission',
    sample: 'You want to use a charger, open a window, leave early, or sit somewhere.',
    chunks: ['Can I ...?', 'Could I just ...?', 'Would it be OK if I ...?'],
    languagePoints: ['can/could for permission', 'just as a softener']
  },
  {
    id: 'u06-gentle-suggestion', unit: 6, level: 'A2', title: 'Make a gentle suggestion',
    source: 'Unit 6: gentle suggestions',
    sample: 'Someone has a small problem and you want to suggest a fix without sounding bossy.',
    chunks: ['Maybe you could ...', 'You might want to ...', 'Why not ...?'],
    languagePoints: ['modal softness', 'avoid commanding tone']
  },
  {
    id: 'u07-future-plan', unit: 7, level: 'A2', title: 'Tell someone your plan',
    source: 'Unit 7: future plans',
    sample: 'You need to say what you are going to do later today or this week.',
    chunks: ['I’m going to ...', 'I’m planning to ...', 'I’ll probably ...'],
    languagePoints: ['going to for plans', 'probably for uncertainty']
  },
  {
    id: 'u07-necessity', unit: 7, level: 'A2', title: 'Say what you have to do',
    source: 'Unit 7: necessity',
    sample: 'You cannot join because of an obligation.',
    chunks: ['I have to ...', 'I’ve got to ...', 'I need to ... first.'],
    languagePoints: ['have to / have got to', 'first to sequence priorities']
  },
  {
    id: 'u07-date-time', unit: 7, level: 'A2', title: 'Clarify a date',
    source: 'Unit 7: dates',
    sample: 'There is confusion over a date for a booking, bill, or meeting.',
    chunks: ['What date is it?', 'Do you mean this Friday or next Friday?', 'Let me double-check the date.'],
    languagePoints: ['date clarification', 'this/next ambiguity']
  },
  {
    id: 'u08-make-appointment', unit: 8, level: 'A2', title: 'Make an appointment',
    source: 'Unit 8: Can I make an appointment?',
    sample: 'You need to book a doctor, repair, interview, or service slot by phone.',
    chunks: ['Can I make an appointment?', 'Do you have anything on ...?', 'What times are available?'],
    languagePoints: ['appointment request', 'availability questions']
  },
  {
    id: 'u08-reschedule', unit: 8, level: 'A2', title: 'Reschedule an appointment',
    source: 'Unit 8: appointments and modals',
    sample: 'You are running late or have a conflict and must change the time.',
    chunks: ['Could we move it to ...?', 'I’m afraid I can’t make it.', 'Would later today work?'],
    languagePoints: ['could for polite change', 'make it = attend']
  },
  {
    id: 'u08-advice-should', unit: 8, level: 'A2', title: 'Give simple advice',
    source: 'Unit 8: can, could, should',
    sample: 'A friend asks what to do about a small practical problem.',
    chunks: ['You should probably ...', 'I’d try ... first.', 'Maybe call them and ask.'],
    languagePoints: ['should for advice', 'I’d as a soft personal stance']
  },
  {
    id: 'u09-recent-event', unit: 9, level: 'B1', title: 'Say what has just happened',
    source: 'Unit 9: recent events',
    sample: 'Something went wrong: you lost an item, missed a bus, or the payment failed.',
    chunks: ['I’ve just ...', 'I think I’ve lost ...', 'Something’s gone wrong.'],
    languagePoints: ['present perfect for recent result', 'just/already/yet']
  },
  {
    id: 'u09-sequence', unit: 9, level: 'B1', title: 'Explain a sequence of events',
    source: 'Unit 9: sequences and past simple',
    sample: 'You need to tell staff or a friend what happened step by step.',
    chunks: ['First ..., then ...', 'After that ...', 'That’s when I noticed ...'],
    languagePoints: ['past simple sequence', 'that’s when for turning point']
  },
  {
    id: 'u09-ask-completed', unit: 9, level: 'B1', title: 'Ask whether something is already done',
    source: 'Unit 9: present perfect questions',
    sample: 'You need to check if someone has sent, booked, paid, or finished something.',
    chunks: ['Have you already ...?', 'Did you manage to ...?', 'Has it gone through?'],
    languagePoints: ['present perfect result', 'manage to for successful completion']
  },
  {
    id: 'u10-preference', unit: 10, level: 'B1', title: 'Express a preference',
    source: 'Unit 10: Which do you prefer?',
    sample: 'You must choose between options and explain quickly why.',
    chunks: ['I prefer ... because ...', 'I’d go for ...', 'This one feels more ...'],
    languagePoints: ['prefer vs would rather', 'brief reason after choice']
  },
  {
    id: 'u10-compare', unit: 10, level: 'B1', title: 'Compare two options',
    source: 'Unit 10: comparison',
    sample: 'You compare routes, products, restaurants, or times for a decision.',
    chunks: ['This is cheaper, but ...', 'That one’s more convenient.', 'It’s not as ... as ...'],
    languagePoints: ['comparatives', 'not as ... as']
  },
  {
    id: 'u11-arrange-meeting', unit: 11, level: 'B1', title: 'Make an arrangement',
    source: 'Unit 11: I’ll see you at half past five',
    sample: 'You need to set a time and place to meet someone.',
    chunks: ['I’ll see you at ...', 'Let’s meet outside ...', 'Does half past five work?'],
    languagePoints: ['time expressions', 'will for arrangement confirmation']
  },
  {
    id: 'u11-buy-ticket', unit: 11, level: 'B1', title: 'Buy a public transport ticket',
    source: 'Unit 11: buying tickets',
    sample: 'You are at a station or bus counter and need a ticket quickly.',
    chunks: ['A single to ..., please.', 'A return ticket, please.', 'What platform does it leave from?'],
    languagePoints: ['transport ticket chunks', 'prepositions in wh-questions']
  },
  {
    id: 'u11-clarify-time', unit: 11, level: 'B1', title: 'Clarify a time',
    source: 'Unit 11: telling the time',
    sample: 'You may have misheard the meeting or departure time.',
    chunks: ['Sorry, did you say ...?', 'Is that quarter past or quarter to?', 'Let me make sure I’ve got that right.'],
    languagePoints: ['repair strategies', 'time phrases']
  },
  {
    id: 'u12-uncertainty', unit: 12, level: 'B1', title: 'Say you are not sure',
    source: 'Unit 12: You can’t be serious!',
    sample: 'Someone asks for an answer and you only have a rough idea.',
    chunks: ['I’m not entirely sure.', 'My gut tells me ...', 'It’s hard to say.'],
    languagePoints: ['safe island chunks', 'hedging']
  },
  {
    id: 'u12-possibility', unit: 12, level: 'B1', title: 'Discuss possibility or probability',
    source: 'Unit 12: possibilities and probabilities',
    sample: 'You need to judge whether something may happen.',
    chunks: ['There’s a chance ...', 'It might ...', 'It probably won’t ...'],
    languagePoints: ['might/probably', 'chance as everyday probability']
  },
  {
    id: 'u12-disbelief', unit: 12, level: 'B1', title: 'React with disbelief',
    source: 'Unit 12: reactions',
    sample: 'Someone tells you surprising or annoying news.',
    chunks: ['You can’t be serious.', 'No way.', 'Are you kidding me?'],
    languagePoints: ['reaction chunks', 'intonation carries meaning']
  },
  {
    id: 'u13-identify-with-detail', unit: 13, level: 'B1', title: 'Identify people with extra detail',
    source: 'Unit 13: The people we met were fantastic',
    sample: 'You need to specify which person or thing you mean without being too long.',
    chunks: ['The person who ...', 'The one that ...', 'The place we went to ...'],
    languagePoints: ['relative clauses', 'keep it short under pressure']
  },
  {
    id: 'u13-add-context', unit: 13, level: 'B1', title: 'Add a quick piece of context',
    source: 'Unit 13: longer sentences and adverbs',
    sample: 'You need to explain why a person, place, or event matters.',
    chunks: ['That’s the guy who helped me.', 'It’s the place we talked about.', 'Basically, it’s ...'],
    languagePoints: ['who/that clauses', 'basically as a simplifying opener']
  },
  {
    id: 'u14-hypothetical-advice', unit: 14, level: 'B1', title: 'Give hypothetical advice',
    source: 'Unit 14: What would you do?',
    sample: 'A friend asks what you would do in a tricky situation.',
    chunks: ['If I were you, I’d ...', 'I’d probably ...', 'It depends, but ...'],
    languagePoints: ['second conditional frame', 'buying time with it depends']
  },
  {
    id: 'u14-discuss-possible-outcome', unit: 14, level: 'B1', title: 'Discuss what might happen',
    source: 'Unit 14: possible outcomes',
    sample: 'You need to warn someone about a possible result without sounding dramatic.',
    chunks: ['If we do that, it might ...', 'The problem is, ...', 'We could end up ...'],
    languagePoints: ['conditional cause-effect', 'could end up']
  },
  {
    id: 'u15-report-message', unit: 15, level: 'B1', title: 'Report what someone said',
    source: 'Unit 15: reported speech',
    sample: 'You need to pass on a message from a colleague, friend, or receptionist.',
    chunks: ['She said you’d ...', 'He told me to ...', 'They asked if ...'],
    languagePoints: ['reported speech', 'asked if for yes/no questions']
  },
  {
    id: 'u15-explain-misunderstanding', unit: 15, level: 'B1', title: 'Explain a misunderstanding',
    source: 'Unit 15: saying, reporting, thinking',
    sample: 'You acted on something you thought someone said, but it turns out wrong.',
    chunks: ['I thought you meant ...', 'Sorry, I must’ve misunderstood.', 'I was under the impression that ...'],
    languagePoints: ['thought/meant', 'must have for deduction']
  }
];

module.exports = { tasks };
