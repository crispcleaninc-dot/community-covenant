/* Community Covenant — Member Connector (Dec 25 2026). Additive only: nothing existing is removed or changed.
 * One place to say "I have a need" or "I want to help", plus a public board of needs placed and needs met.
 *  - I have a need   : what it is, exact amount and currency, due date, whether it grows if unpaid, household,
 *                      income and work, what they already asked of family/church/programs, skills (so we can help
 *                      them find income), who to pay (provider), prayer request, photo of the bill. PRIVATE: only the
 *                      Community Covenant team sees it (server sheet "Covenant — Needs").
 *  - I want to help  : pray, give, job leads, skills, connections, visit/call; which kinds of need (sheet "Covenant — Helpers").
 *  - Needs board     : PUBLIC counts by type, plus (only if the member says yes) screen name, age range, country, type and amount,
 *                      shown in the currency of the person in need and of the person looking. Never a real name or story.
 *                      v3: identity, location and the bill are checked by the team before any help is given.
 *  - Ticker          : a one-line scrolling board on the home screen ("Needs placed 12 · Needs met 5 · Medical · Rent ...").
 * Biblical frame shown in the sheet: Acts 4:35, Acts 6:3, 1 Tim 5:4,8, 2 Thess 3:10, 2 Cor 8:21, Psalm 121:1-2.
 * v2 (Dec 25 2026): fill out the need first; at Send the person joins (free) or signs in. Status emails follow automatically.
 * v6 (Dec 27 2026): "Just talk to us": 4 taps (picture, voice, name and email, send); how-to video in sw/en/fr/es; links that open in a language
 *                    (#connector-sw). The one-question-at-a-time way and the whole form are still there.
 * v5 (Dec 26 2026): the public board shows the country only (never the town) and an age range; new screens with pictures: photo header, photo tiles
 *                    for each kind of need, bill photo preview, needs shown as cards with "I can help with this". Nothing removed.
 * v4 (Dec 25 2026): 20 languages, one question at a time, voice message, and help from the team to fill it out.
 * Server: server/CovenantNeeds.gs (needWords, needInvite, needSubmit, helperSubmit, needsBoard, myNeeds). Opens from the home screen and #connector link. */
(function () {
  'use strict';
  var TYPES = ['Medical', 'Rent / housing', 'Food', 'Utilities', 'School fees', 'Transport', 'Loan / debt', 'Funeral', 'Work / income', 'Other'];
  var WAYS = ['Pray', 'Give money', 'Job leads / work', 'Skills / services', 'Connections / referrals', 'Visit or call'];
  var GROUP_URL = 'https://www.facebook.com/groups/faithandfindingsforum';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function $(id) { return document.getElementById(id); }
  function user() { try { return (typeof currentUser !== 'undefined' && currentUser) ? currentUser : null; } catch (e) { return null; } }
  function run(fn, args, ok, fail) {
    try {
      var r = google.script.run.withSuccessHandler(ok).withFailureHandler(fail || function () { ok({ success: false, message: 'Could not reach the server. Check your connection and try again.' }); });
      r[fn].apply(r, args);
    } catch (e) { (fail || ok)({ success: false, message: 'Could not send from here.' }); }
  }

  /* ---------- languages (v4, Dec 25 2026) ----------
   * L('English text') gives the same text in the person's language. Swahili, French and Spanish are written here
   * ([sw, fr, es]); other languages are translated by the server (needWords) and kept on the phone. Missing = English. */
  var LANGS = [['en', 'English'], ['sw', 'Kiswahili'], ['fr', 'Fran\u00E7ais'], ['es', 'Espa\u00F1ol'], ['pt', 'Portugu\u00EAs'], ['ht', 'Krey\u00F2l ayisyen'], ['ar', '\u0627\u0644\u0639\u0631\u0628\u064A\u0629'], ['am', '\u12A0\u121B\u122D\u129B'], ['so', 'Soomaali'], ['rw', 'Ikinyarwanda'], ['yo', 'Yor\u00F9b\u00E1'], ['ig', 'Igbo'], ['ha', 'Hausa'], ['zu', 'isiZulu'], ['sn', 'chiShona'], ['ny', 'Chichewa'], ['hi', '\u0939\u093F\u0928\u094D\u0926\u0940'], ['ur', '\u0627\u0631\u062F\u0648'], ['tl', 'Filipino'], ['zh-CN', '\u4E2D\u6587']];
  var SPEAK = { en: '', sw: 'sw-KE', fr: 'fr-FR', es: 'es-ES', pt: 'pt-BR', ar: 'ar-EG', am: 'am-ET', zu: 'zu-ZA', hi: 'hi-IN', ur: 'ur-PK', tl: 'fil-PH', 'zh-CN': 'zh-CN' };
  var W = {
    'Back': ['Rudi', 'Retour', 'Atr\u00E1s'],
    'Next': ['Endelea', 'Suivant', 'Siguiente'],
    'Skip': ['Ruka', 'Passer', 'Omitir'],
    'I have a need': ['Nina hitaji', 'J\u2019ai un besoin', 'Tengo una necesidad'],
    'I want to help': ['Nataka kusaidia', 'Je veux aider', 'Quiero ayudar'],
    'Needs board': ['Ubao wa mahitaji', 'Tableau des besoins', 'Tablero de necesidades'],
    'Choose your language': ['Chagua lugha yako', 'Choisissez votre langue', 'Elija su idioma'],
    'Other languages': ['Lugha nyingine', 'Autres langues', 'Otros idiomas'],
    'How do you want to do this?': ['Ungependa kujaza vipi?', 'Comment voulez-vous faire ?', '\u00BFC\u00F3mo quiere hacerlo?'],
    'One question at a time (easiest)': ['Swali moja kwa wakati (rahisi zaidi)', 'Une question \u00E0 la fois (le plus facile)', 'Una pregunta a la vez (lo m\u00E1s f\u00E1cil)'],
    'One question at a time': ['Swali moja kwa wakati', 'Une question \u00E0 la fois', 'Una pregunta a la vez'],
    'Just talk to us (easiest)': ['Zungumza nasi (rahisi zaidi)', 'Parlez-nous (le plus facile)', 'H\u00E1blenos (lo m\u00E1s f\u00E1cil)'],
    'Watch how to do it (1 minute)': ['Tazama jinsi ya kufanya (dakika 1)', 'Voir comment faire (1 minute)', 'Vea c\u00F3mo hacerlo (1 minuto)'],
    'Tap the button and talk': ['Bonyeza kitufe na uzungumze', 'Appuyez sur le bouton et parlez', 'Toque el bot\u00F3n y hable'],
    'Tell us these things, in any language:': ['Tuambie mambo haya, kwa lugha yoyote:', 'Dites-nous ces choses, dans n\u2019importe quelle langue :', 'D\u00EDganos estas cosas, en cualquier idioma:'],
    'Or write it here': ['Au andika hapa', 'Ou \u00E9crivez ici', 'O escr\u00EDbalo aqu\u00ED'],
    'If the microphone does not open, tap the three dots at the top and choose "Open in Chrome" or "Open in browser".': ['Maikrofoni isipofunguka, bonyeza nukta tatu juu kisha uchague "Open in Chrome" au "Open in browser".', 'Si le micro ne s\u2019ouvre pas, touchez les trois points en haut et choisissez \u00AB Open in Chrome \u00BB ou \u00AB Open in browser \u00BB.', 'Si el micr\u00F3fono no se abre, toque los tres puntos de arriba y elija "Open in Chrome" o "Open in browser".'],
    'See the whole form': ['Ona fomu yote', 'Voir tout le formulaire', 'Ver todo el formulario'],
    'I need someone to help me fill it out': ['Nahitaji mtu wa kunisaidia kujaza', 'J\u2019ai besoin d\u2019aide pour le remplir', 'Necesito que alguien me ayude a llenarlo'],
    'You can hand this phone to someone you trust, or a person on our team can fill it out for you. Send us these five things in a message:': ['Unaweza kumpa mtu unayemwamini simu hii, au mtu wa timu yetu akujazie. Tutumie mambo haya matano kwa ujumbe:', 'Vous pouvez donner ce t\u00E9l\u00E9phone \u00E0 une personne de confiance, ou quelqu\u2019un de notre \u00E9quipe peut le remplir pour vous. Envoyez-nous ces cinq choses dans un message :', 'Puede darle este tel\u00E9fono a alguien de confianza, o una persona de nuestro equipo puede llenarlo por usted. Env\u00EDenos estas cinco cosas en un mensaje:'],
    'Your name and email': ['Jina lako na barua pepe', 'Votre nom et votre e-mail', 'Su nombre y correo electr\u00F3nico'],
    'Your country and town': ['Nchi na mji wako', 'Votre pays et votre ville', 'Su pa\u00EDs y ciudad'],
    'What you need': ['Unachohitaji', 'Ce dont vous avez besoin', 'Lo que necesita'],
    'How much money, and by what date': ['Kiasi cha pesa, na mwisho ni tarehe gani', 'Combien d\u2019argent, et pour quelle date', 'Cu\u00E1nto dinero y para qu\u00E9 fecha'],
    'Who must be paid': ['Nani anapaswa kulipwa', 'Qui doit \u00EAtre pay\u00E9', 'A qui\u00E9n hay que pagar'],
    'Message our team': ['Tuma ujumbe kwa timu yetu', '\u00C9crire \u00E0 notre \u00E9quipe', 'Escribir a nuestro equipo'],
    'Your answers stay on this phone while you type. You can stop and come back.': ['Majibu yako yanabaki kwenye simu hii unapoandika. Unaweza kuacha na kurudi baadaye.', 'Vos r\u00E9ponses restent sur ce t\u00E9l\u00E9phone pendant que vous \u00E9crivez. Vous pouvez arr\u00EAter et revenir.', 'Sus respuestas quedan en este tel\u00E9fono mientras escribe. Puede parar y volver.'],
    'You can write in your own language. We translate it for our team.': ['Unaweza kuandika kwa lugha yako. Tutaitafsiri kwa ajili ya timu yetu.', 'Vous pouvez \u00E9crire dans votre langue. Nous traduisons pour notre \u00E9quipe.', 'Puede escribir en su idioma. Lo traducimos para nuestro equipo.'],
    'This language was translated by a computer. Some words may be wrong.': ['Lugha hii ilitafsiriwa na kompyuta. Baadhi ya maneno yanaweza kuwa na makosa.', 'Cette langue a \u00E9t\u00E9 traduite par un ordinateur. Certains mots peuvent \u00EAtre faux.', 'Este idioma fue traducido por una computadora. Algunas palabras pueden estar mal.'],
    'Listen': ['Sikiliza', '\u00C9couter', 'Escuchar'],
    'Where do you live?': ['Unaishi wapi?', 'O\u00F9 habitez-vous ?', '\u00BFD\u00F3nde vive?'],
    'What do you need help with?': ['Unahitaji msaada wa nini?', 'Pour quoi avez-vous besoin d\u2019aide ?', '\u00BFCon qu\u00E9 necesita ayuda?'],
    'Tell us what happened': ['Tueleze kilichotokea', 'Dites-nous ce qui se passe', 'Cu\u00E9ntenos qu\u00E9 pas\u00F3'],
    'Write a few words, or record your voice. Use any language.': ['Andika maneno machache, au rekodi sauti yako. Tumia lugha yoyote.', '\u00C9crivez quelques mots, ou enregistrez votre voix. Utilisez n\u2019importe quelle langue.', 'Escriba unas palabras o grabe su voz. Use cualquier idioma.'],
    'How much money is needed?': ['Ni pesa ngapi zinahitajika?', 'Combien d\u2019argent faut-il ?', '\u00BFCu\u00E1nto dinero se necesita?'],
    'When must it be paid?': ['Inapaswa kulipwa lini?', 'Quand faut-il payer ?', '\u00BFCu\u00E1ndo hay que pagarlo?'],
    'Who must be paid?': ['Nani anapaswa kulipwa?', 'Qui doit \u00EAtre pay\u00E9 ?', '\u00BFA qui\u00E9n hay que pagar?'],
    'Who are you?': ['Wewe ni nani?', 'Qui \u00EAtes-vous ?', '\u00BFQui\u00E9n es usted?'],
    'Work and prayer': ['Kazi na maombi', 'Travail et pri\u00E8re', 'Trabajo y oraci\u00F3n'],
    'You can skip this. It helps us look for work for you and pray with you.': ['Unaweza kuruka hii. Inatusaidia kukutafutia kazi na kuomba pamoja nawe.', 'Vous pouvez passer. Cela nous aide \u00E0 vous chercher du travail et \u00E0 prier avec vous.', 'Puede omitir esto. Nos ayuda a buscarle trabajo y a orar con usted.'],
    'Check and send': ['Angalia na utume', 'V\u00E9rifier et envoyer', 'Revisar y enviar'],
    'Record my voice': ['Rekodi sauti yangu', 'Enregistrer ma voix', 'Grabar mi voz'],
    'Stop recording': ['Acha kurekodi', 'Arr\u00EAter', 'Parar'],
    'Delete recording': ['Futa rekodi', 'Supprimer l\u2019enregistrement', 'Borrar grabaci\u00F3n'],
    'Recording. Speak now, up to 1 minute.': ['Inarekodi. Ongea sasa, hadi dakika 1.', 'Enregistrement. Parlez maintenant, 1 minute au maximum.', 'Grabando. Hable ahora, hasta 1 minuto.'],
    'Recording saved. Listen to it here.': ['Rekodi imehifadhiwa. Isikilize hapa.', 'Enregistrement gard\u00E9. \u00C9coutez-le ici.', 'Grabaci\u00F3n guardada. Esc\u00FAchela aqu\u00ED.'],
    'The microphone did not open here. Choose a voice recording from your phone, or write.': ['Maikrofoni haikufunguka hapa. Chagua rekodi ya sauti kwenye simu yako, au andika.', 'Le micro ne s\u2019est pas ouvert ici. Choisissez un enregistrement sur votre t\u00E9l\u00E9phone, ou \u00E9crivez.', 'El micr\u00F3fono no se abri\u00F3 aqu\u00ED. Elija una grabaci\u00F3n de su tel\u00E9fono o escriba.'],
    'That recording is too long. Please keep it under 1 minute.': ['Rekodi hiyo ni ndefu sana. Tafadhali iwe chini ya dakika 1.', 'Cet enregistrement est trop long. Moins de 1 minute, s\u2019il vous pla\u00EEt.', 'Esa grabaci\u00F3n es muy larga. Menos de 1 minuto, por favor.'],
    'Voice message added': ['Ujumbe wa sauti umeongezwa', 'Message vocal ajout\u00E9', 'Mensaje de voz agregado'],
    'Medical': ['Matibabu', 'Sant\u00E9', 'M\u00E9dico'], 'Rent / housing': ['Kodi / nyumba', 'Loyer / logement', 'Alquiler / vivienda'], 'Food': ['Chakula', 'Nourriture', 'Comida'], 'Utilities': ['Umeme / maji', 'Eau / \u00E9lectricit\u00E9', 'Luz / agua'], 'School fees': ['Karo ya shule', 'Frais scolaires', 'Escuela'], 'Transport': ['Usafiri', 'Transport', 'Transporte'], 'Loan / debt': ['Mkopo / deni', 'Pr\u00EAt / dette', 'Pr\u00E9stamo / deuda'], 'Funeral': ['Mazishi', 'Fun\u00E9railles', 'Funeral'], 'Work / income': ['Kazi / kipato', 'Travail / revenu', 'Trabajo / ingresos'], 'Other': ['Nyingine', 'Autre', 'Otro'],
    'Yes': ['Ndiyo', 'Oui', 'S\u00ED'], 'No': ['Hapana', 'Non', 'No'], 'Not sure': ['Sina uhakika', 'Pas s\u00FBr', 'No s\u00E9'],
    'Your name': ['Jina lako', 'Votre nom', 'Su nombre'], 'Email': ['Barua pepe', 'E-mail', 'Correo electr\u00F3nico'], 'Phone / WhatsApp': ['Simu / WhatsApp', 'T\u00E9l\u00E9phone / WhatsApp', 'Tel\u00E9fono / WhatsApp'], 'Country': ['Nchi', 'Pays', 'Pa\u00EDs'], 'City / State / County': ['Mji / Kaunti', 'Ville / r\u00E9gion', 'Ciudad / regi\u00F3n'],
    'We send news about your request to this email.': ['Tunatuma habari za ombi lako kwenye barua pepe hii.', 'Nous envoyons les nouvelles de votre demande \u00E0 cet e-mail.', 'Enviamos noticias de su solicitud a este correo.'],
    'Tell us exactly what is needed so we can pray, look for help where you live, and, when we can, pay the bill straight to the provider. Only the Community Covenant team sees these answers. The public board never shows your name, contact details or story.': ['Tueleze hasa kinachohitajika ili tuombe, tutafute msaada unapoishi, na tukiweza, tulipe bili moja kwa moja kwa mtoa huduma. Ni timu ya Community Covenant tu inayoona majibu haya. Ubao wa umma hauonyeshi kamwe jina lako, mawasiliano yako au habari zako.', 'Dites-nous exactement ce qu\u2019il faut afin que nous puissions prier, chercher de l\u2019aide pr\u00E8s de chez vous et, si possible, payer la facture directement au fournisseur. Seule l\u2019\u00E9quipe de Community Covenant voit ces r\u00E9ponses. Le tableau public ne montre jamais votre nom, vos coordonn\u00E9es ni votre histoire.', 'D\u00EDganos exactamente qu\u00E9 se necesita para que podamos orar, buscar ayuda donde vive y, si podemos, pagar la cuenta directamente al proveedor. Solo el equipo de Community Covenant ve estas respuestas. El tablero p\u00FAblico nunca muestra su nombre, sus datos ni su historia.'],
    'Before you can receive help, the team must check who you are, where you live, and the bill or other proof of the need. When help comes, we pay the provider directly when possible, or ask for the receipt. Please do not upload a picture of your ID here.': ['Kabla ya kupokea msaada, timu lazima ihakikishe wewe ni nani, unaishi wapi, na bili au uthibitisho mwingine wa hitaji. Msaada ukipatikana, tunamlipa mtoa huduma moja kwa moja inapowezekana, au tunaomba risiti. Tafadhali usiweke picha ya kitambulisho chako hapa.', 'Avant de recevoir de l\u2019aide, l\u2019\u00E9quipe doit v\u00E9rifier qui vous \u00EAtes, o\u00F9 vous habitez, et la facture ou une autre preuve du besoin. Quand l\u2019aide arrive, nous payons le fournisseur directement si possible, ou nous demandons le re\u00E7u. N\u2019envoyez pas de photo de votre pi\u00E8ce d\u2019identit\u00E9 ici.', 'Antes de recibir ayuda, el equipo debe comprobar qui\u00E9n es usted, d\u00F3nde vive y la factura u otra prueba de la necesidad. Cuando llega la ayuda, pagamos directamente al proveedor si es posible, o pedimos el recibo. No suba aqu\u00ED una foto de su identificaci\u00F3n.'],
    'Fill this out first. When you press Send, you will join Community Covenant (free) or sign in, so we can email you a status update every day.': ['Jaza hii kwanza. Ukibonyeza Tuma, utajiunga na Community Covenant (bure) au utaingia, ili tukutumie habari za ombi lako kila siku kwa barua pepe.', 'Remplissez ceci d\u2019abord. Quand vous appuyez sur Envoyer, vous rejoignez Community Covenant (gratuit) ou vous vous connectez, pour recevoir chaque jour des nouvelles par e-mail.', 'Llene esto primero. Al tocar Enviar, se unir\u00E1 a Community Covenant (gratis) o iniciar\u00E1 sesi\u00F3n, para que le enviemos noticias cada d\u00EDa por correo.'],
    'What kind of need?': ['Ni hitaji la aina gani?', 'Quel genre de besoin ?', '\u00BFQu\u00E9 tipo de necesidad?'],
    'What exactly is needed?': ['Ni nini hasa kinahitajika?', 'De quoi avez-vous besoin exactement ?', '\u00BFQu\u00E9 se necesita exactamente?'],
    'Example: my mum needs treatment at the county hospital': ['Mfano: mama yangu anahitaji matibabu katika hospitali ya kaunti', 'Exemple : ma m\u00E8re a besoin de soins \u00E0 l\u2019h\u00F4pital', 'Ejemplo: mi mam\u00E1 necesita tratamiento en el hospital'],
    'Currency': ['Sarafu', 'Monnaie', 'Moneda'], 'Exact amount': ['Kiasi kamili', 'Montant exact', 'Cantidad exacta'],
    'About how much in US dollars? (if you know)': ['Kama dola ngapi za Marekani? (ukijua)', 'Environ combien en dollars am\u00E9ricains ? (si vous savez)', '\u00BFCu\u00E1nto m\u00E1s o menos en d\u00F3lares? (si lo sabe)'],
    'When is it due?': ['Mwisho wa kulipa ni lini?', 'Pour quelle date ?', '\u00BFPara qu\u00E9 fecha?'],
    'Will it grow if it isn\u2019t paid? (late fees, interest, daily hospital charges)': ['Je, itaongezeka isipolipwa? (faini, riba, gharama za hospitali za kila siku)', 'Le montant va-t-il augmenter s\u2019il n\u2019est pas pay\u00E9 ? (frais de retard, int\u00E9r\u00EAts, frais d\u2019h\u00F4pital par jour)', '\u00BFAumentar\u00E1 si no se paga? (recargos, intereses, cargos diarios del hospital)'],
    'If yes, how much and how often?': ['Kama ndiyo, kiasi gani na mara ngapi?', 'Si oui, combien et \u00E0 quelle fr\u00E9quence ?', 'Si es as\u00ED, \u00BFcu\u00E1nto y cada cu\u00E1nto?'],
    'People in your household': ['Watu nyumbani kwako', 'Personnes dans votre foyer', 'Personas en su hogar'],
    'Monthly income (any)': ['Kipato cha mwezi (chochote)', 'Revenu par mois', 'Ingreso al mes'], '0 is okay': ['0 ni sawa', '0 est accept\u00E9', '0 est\u00E1 bien'],
    'Do you work? What do you do?': ['Je, unafanya kazi? Kazi gani?', 'Travaillez-vous ? Que faites-vous ?', '\u00BFTrabaja? \u00BFEn qu\u00E9?'],
    'Who have you already asked? (family, church, chama, government or health programs)': ['Umeshaomba nani? (familia, kanisa, chama, serikali au mipango ya afya)', '\u00C0 qui avez-vous d\u00E9j\u00E0 demand\u00E9 ? (famille, \u00E9glise, tontine, \u00C9tat ou programmes de sant\u00E9)', '\u00BFA qui\u00E9n ya le pidi\u00F3? (familia, iglesia, gobierno o programas de salud)'],
    'What work can you do? (so we can look for income for you)': ['Unaweza kufanya kazi gani? (ili tukutafutie kipato)', 'Quel travail pouvez-vous faire ? (pour vous chercher un revenu)', '\u00BFQu\u00E9 trabajo puede hacer? (para buscarle ingresos)'],
    'Example: cooking, hair, driving, teaching': ['Mfano: kupika, kusuka nywele, kuendesha gari, kufundisha', 'Exemple : cuisine, coiffure, conduite, enseignement', 'Ejemplo: cocinar, peinar, conducir, ense\u00F1ar'],
    'Who would be paid? (hospital, landlord, school, lender)': ['Nani atalipwa? (hospitali, mwenye nyumba, shule, mkopeshaji)', 'Qui serait pay\u00E9 ? (h\u00F4pital, propri\u00E9taire, \u00E9cole, pr\u00EAteur)', '\u00BFA qui\u00E9n se pagar\u00EDa? (hospital, due\u00F1o de la casa, escuela, prestamista)'],
    'Photo of the bill, invoice or notice': ['Picha ya bili, ankara au notisi', 'Photo de la facture ou de l\u2019avis', 'Foto de la factura o del aviso'],
    'What should we pray for?': ['Tuombe kwa ajili ya nini?', 'Pour quoi devons-nous prier ?', '\u00BFPor qu\u00E9 debemos orar?'],
    'I understand: the team prays first, reviews every need, checks my identity, my location and proof of the need before any help is given, and pays the provider directly when possible. Help depends on what God provides through the members and is not promised. The team may also point me to help where I live.': ['Naelewa: timu huomba kwanza, hukagua kila hitaji, huhakikisha utambulisho wangu, mahali ninapoishi na uthibitisho wa hitaji kabla ya msaada wowote kutolewa, na humlipa mtoa huduma moja kwa moja inapowezekana. Msaada unategemea kile Mungu anachotoa kupitia wanachama, na hauahidiwi. Timu pia inaweza kunielekeza kwa msaada ulio karibu nami.', 'Je comprends : l\u2019\u00E9quipe prie d\u2019abord, examine chaque besoin, v\u00E9rifie mon identit\u00E9, mon lieu de vie et la preuve du besoin avant toute aide, et paie le fournisseur directement si possible. L\u2019aide d\u00E9pend de ce que Dieu donne par les membres et n\u2019est pas promise. L\u2019\u00E9quipe peut aussi m\u2019orienter vers une aide pr\u00E8s de chez moi.', 'Entiendo: el equipo ora primero, revisa cada necesidad, comprueba mi identidad, d\u00F3nde vivo y la prueba de la necesidad antes de dar ayuda, y paga directamente al proveedor si es posible. La ayuda depende de lo que Dios provee por medio de los miembros y no est\u00E1 prometida. El equipo tambi\u00E9n puede indicarme ayuda donde vivo.'],
    'Show my need on the public board.': ['Onyesha hitaji langu kwenye ubao wa umma.', 'Montrer mon besoin sur le tableau public.', 'Mostrar mi necesidad en el tablero p\u00FAblico.'],
    'People will see a random screen name (like Lily-4821), my age range (like 30s), my country only, the type of need and the amount. Never my name or my town. If you leave this empty, only the count goes up.': ['Watu wataona jina la siri (kama Lily-4821), kundi la umri wangu (kama miaka 30 na zaidi), nchi yangu tu, aina ya hitaji na kiasi. Kamwe si jina langu wala mji wangu. Ukiacha wazi, idadi tu ndiyo itaongezeka.', 'Les gens verront un faux nom (comme Lily-4821), ma tranche d\u2019\u00E2ge (comme la trentaine), mon pays seulement, le type de besoin et le montant. Jamais mon nom ni ma ville. Si vous laissez vide, seul le nombre augmente.', 'La gente ver\u00E1 un nombre inventado (como Lily-4821), mi rango de edad (como 30 a 39), solo mi pa\u00EDs, el tipo de necesidad y la cantidad. Nunca mi nombre ni mi ciudad. Si lo deja vac\u00EDo, solo sube el n\u00FAmero.'],
    'Add a photo of the bill': ['Weka picha ya bili', 'Ajouter une photo de la facture', 'Agregar una foto de la factura'],
    'Change photo': ['Badilisha picha', 'Changer la photo', 'Cambiar la foto'],
    'Remove photo': ['Ondoa picha', 'Retirer la photo', 'Quitar la foto'],
    'Send my need to the team': ['Tuma hitaji langu kwa timu', 'Envoyer mon besoin \u00E0 l\u2019\u00E9quipe', 'Enviar mi necesidad al equipo'],
    'Sending\u2026': ['Inatuma\u2026', 'Envoi\u2026', 'Enviando\u2026'],
    'Please choose one.': ['Tafadhali chagua moja.', 'Choisissez une r\u00E9ponse.', 'Elija una.'],
    'Please add your name.': ['Tafadhali andika jina lako.', 'Ajoutez votre nom.', 'Escriba su nombre.'],
    'Please add your email. Your status updates are sent there.': ['Tafadhali andika barua pepe yako. Habari za ombi lako zinatumwa huko.', 'Ajoutez votre e-mail. Les nouvelles y sont envoy\u00E9es.', 'Escriba su correo. All\u00ED se env\u00EDan las noticias.'],
    'Please tell us what is needed.': ['Tafadhali tueleze kinachohitajika.', 'Dites-nous ce qu\u2019il faut.', 'D\u00EDganos qu\u00E9 se necesita.'],
    'Please check the box to agree to how the Member Connector works.': ['Tafadhali weka alama kwenye kisanduku cha \u201CNaelewa\u201D.', 'Cochez la case \u00AB Je comprends \u00BB.', 'Marque la casilla \u201CEntiendo\u201D.'],
    'One last step: check your email': ['Hatua ya mwisho: angalia barua pepe yako', 'Derni\u00E8re \u00E9tape : ouvrez votre e-mail', '\u00DAltimo paso: revise su correo'],
    'We saved your need. Your reference is': ['Tumehifadhi hitaji lako. Namba yako ni', 'Votre besoin est enregistr\u00E9. Votre num\u00E9ro est', 'Guardamos su necesidad. Su n\u00FAmero es'],
    'We sent an email to': ['Tumetuma barua pepe kwa', 'Nous avons envoy\u00E9 un e-mail \u00E0', 'Enviamos un correo a'],
    'Open it and tap the button that says "Verify Email". Your need then goes to the team by itself. You do not have to fill this out again.': ['Ifungue na ubonyeze kitufe kilichoandikwa "Verify Email". Kisha hitaji lako litaenda kwa timu lenyewe. Huhitaji kujaza tena.', 'Ouvrez-le et touchez le bouton \u00AB Verify Email \u00BB. Votre besoin ira ensuite \u00E0 l\u2019\u00E9quipe tout seul. Vous n\u2019avez pas \u00E0 recommencer.', '\u00C1bralo y toque el bot\u00F3n que dice "Verify Email". Su necesidad llegar\u00E1 sola al equipo. No tiene que llenarlo otra vez.'],
    'No email? Check spam, or tap here to send it again.': ['Huoni barua pepe? Angalia spam, au bonyeza hapa tuitume tena.', 'Pas d\u2019e-mail ? Regardez dans les spams, ou touchez ici pour le renvoyer.', '\u00BFNo lleg\u00F3? Revise el spam o toque aqu\u00ED para enviarlo otra vez.'],
    'Received. Your reference is': ['Tumepokea. Namba yako ni', 'Bien re\u00E7u. Votre num\u00E9ro est', 'Recibido. Su n\u00FAmero es'],
    'The team will review it and pray.': ['Timu itaikagua na kuomba.', 'L\u2019\u00E9quipe va l\u2019examiner et prier.', 'El equipo la revisar\u00E1 y orar\u00E1.'],
    'We will email you every day with the status until it is met.': ['Tutakutumia barua pepe kila siku kuhusu hali yake hadi hitaji litimizwe.', 'Nous vous \u00E9crirons chaque jour jusqu\u2019\u00E0 ce que le besoin soit satisfait.', 'Le escribiremos cada d\u00EDa hasta que se cubra.'],
    'You are not alone. If you are thinking about ending your life or are in danger, call or text 988 (US) or your local emergency number right now. A person from our team is being told.': ['Hauko peke yako. Kama unafikiria kukatisha maisha yako au uko hatarini, piga simu sasa hivi kwa namba ya dharura ya nchi yako, au 988 ukiwa Marekani. Mtu wa timu yetu anaarifiwa.', 'Vous n\u2019\u00EAtes pas seul(e). Si vous pensez \u00E0 mettre fin \u00E0 vos jours ou si vous \u00EAtes en danger, appelez tout de suite le num\u00E9ro d\u2019urgence de votre pays, ou le 988 aux \u00C9tats-Unis. Une personne de notre \u00E9quipe est pr\u00E9venue.', 'No est\u00E1 solo(a). Si piensa en quitarse la vida o est\u00E1 en peligro, llame ahora mismo al n\u00FAmero de emergencia de su pa\u00EDs, o al 988 en Estados Unidos. Estamos avisando a una persona del equipo.'],
    'Could not send. Your answers are saved on this phone. Please try again.': ['Haikutumwa. Majibu yako yamehifadhiwa kwenye simu hii. Tafadhali jaribu tena.', 'L\u2019envoi a \u00E9chou\u00E9. Vos r\u00E9ponses sont gard\u00E9es sur ce t\u00E9l\u00E9phone. R\u00E9essayez.', 'No se pudo enviar. Sus respuestas est\u00E1n guardadas en este tel\u00E9fono. Intente otra vez.'],
    'Join to send your need': ['Jiunge ili kutuma hitaji lako', 'Rejoignez-nous pour envoyer', '\u00DAnase para enviar su necesidad'],
    'Sign in to send your need': ['Ingia ili kutuma hitaji lako', 'Connectez-vous pour envoyer', 'Inicie sesi\u00F3n para enviar'],
    'Almost done. Join Community Covenant to send your need. It is free.': ['Karibu umalize. Jiunge na Community Covenant ili kutuma hitaji lako. Ni bure.', 'Presque fini. Rejoignez Community Covenant pour envoyer votre besoin. C\u2019est gratuit.', 'Casi termina. \u00DAnase a Community Covenant para enviar su necesidad. Es gratis.'],
    'You already have an account with this email. Sign in to send your need.': ['Tayari una akaunti yenye barua pepe hii. Ingia ili kutuma hitaji lako.', 'Vous avez d\u00E9j\u00E0 un compte avec cet e-mail. Connectez-vous.', 'Ya tiene una cuenta con este correo. Inicie sesi\u00F3n.'],
    'Please sign in again to send your need.': ['Tafadhali ingia tena ili kutuma hitaji lako.', 'Reconnectez-vous pour envoyer votre besoin.', 'Inicie sesi\u00F3n otra vez para enviar.'],
    'Sign in with the email you joined with.': ['Ingia kwa barua pepe uliyojiunga nayo.', 'Connectez-vous avec l\u2019e-mail de votre inscription.', 'Inicie sesi\u00F3n con el correo con el que se uni\u00F3.'],
    'change': ['badilisha', 'changer', 'cambiar'],
    'Date of birth': ['Tarehe ya kuzaliwa', 'Date de naissance', 'Fecha de nacimiento'],
    'Make a password (8 or more characters)': ['Tengeneza nenosiri (herufi 8 au zaidi)', 'Cr\u00E9ez un mot de passe (8 caract\u00E8res ou plus)', 'Cree una contrase\u00F1a (8 letras o n\u00FAmeros o m\u00E1s)'],
    'Password': ['Nenosiri', 'Mot de passe', 'Contrase\u00F1a'], 'Show password': ['Onyesha nenosiri', 'Montrer le mot de passe', 'Mostrar contrase\u00F1a'], 'Hide password': ['Ficha nenosiri', 'Cacher le mot de passe', 'Ocultar contrase\u00F1a'],
    'I have read and agree to the Privacy Notice and Terms of Service. I will get an email about my request each day while it is open, and I can stop the daily ones any time.': ['Nimesoma na ninakubali Ilani ya Faragha na Masharti ya Huduma. Nitapata barua pepe kuhusu ombi langu kila siku likiwa wazi, na ninaweza kusimamisha za kila siku wakati wowote.', 'J\u2019ai lu et j\u2019accepte l\u2019avis de confidentialit\u00E9 et les conditions. Je recevrai un e-mail chaque jour tant que ma demande est ouverte, et je peux arr\u00EAter ces e-mails quand je veux.', 'He le\u00EDdo y acepto el aviso de privacidad y los t\u00E9rminos. Recibir\u00E9 un correo cada d\u00EDa mientras mi solicitud est\u00E9 abierta, y puedo parar los diarios cuando quiera.'],
    'Read the Privacy Notice & Terms': ['Soma Ilani ya Faragha na Masharti (Kiingereza)', 'Lire la confidentialit\u00E9 et les conditions (en anglais)', 'Leer la privacidad y los t\u00E9rminos (en ingl\u00E9s)'],
    'Join and send my need': ['Jiunge na utume hitaji langu', 'M\u2019inscrire et envoyer', 'Unirme y enviar'], 'Sign in and send my need': ['Ingia na utume hitaji langu', 'Me connecter et envoyer', 'Iniciar sesi\u00F3n y enviar'],
    'Already a member?': ['Tayari ni mwanachama?', 'D\u00E9j\u00E0 membre ?', '\u00BFYa es miembro?'], 'Sign in': ['Ingia', 'Se connecter', 'Iniciar sesi\u00F3n'], 'Forgot password?': ['Umesahau nenosiri?', 'Mot de passe oubli\u00E9 ?', '\u00BFOlvid\u00F3 su contrase\u00F1a?'],
    'Please add your date of birth.': ['Tafadhali weka tarehe yako ya kuzaliwa.', 'Ajoutez votre date de naissance.', 'Escriba su fecha de nacimiento.'],
    'Your password needs 8 or more characters.': ['Nenosiri lako linahitaji herufi 8 au zaidi.', 'Votre mot de passe doit avoir 8 caract\u00E8res ou plus.', 'Su contrase\u00F1a necesita 8 letras o n\u00FAmeros o m\u00E1s.'],
    'Please check the box to agree.': ['Tafadhali weka alama kwenye kisanduku ili kukubali.', 'Cochez la case pour accepter.', 'Marque la casilla para aceptar.'],
    'Creating your account. Please stay on this page\u2026': ['Tunatengeneza akaunti yako. Tafadhali usifunge ukurasa huu\u2026', 'Cr\u00E9ation de votre compte. Restez sur cette page\u2026', 'Creando su cuenta. No cierre esta p\u00E1gina\u2026'],
    'Could not create your account. Please try again.': ['Akaunti haikutengenezwa. Tafadhali jaribu tena.', 'Le compte n\u2019a pas \u00E9t\u00E9 cr\u00E9\u00E9. R\u00E9essayez.', 'No se pudo crear la cuenta. Intente otra vez.'],
    'Please type your password.': ['Tafadhali andika nenosiri lako.', '\u00C9crivez votre mot de passe.', 'Escriba su contrase\u00F1a.'], 'Signing you in\u2026': ['Unaingia\u2026', 'Connexion\u2026', 'Iniciando sesi\u00F3n\u2026'],
    'Incorrect password. Try again or use Forgot Password.': ['Nenosiri si sahihi. Jaribu tena au bonyeza \u201CUmesahau nenosiri?\u201D', 'Mot de passe incorrect. R\u00E9essayez ou touchez \u00AB Mot de passe oubli\u00E9 ? \u00BB', 'Contrase\u00F1a incorrecta. Intente otra vez o toque \u201C\u00BFOlvid\u00F3 su contrase\u00F1a?\u201D'],
    'My requests': ['Maombi yangu', 'Mes demandes', 'Mis solicitudes'], 'Request': ['Ombi', 'Demande', 'Solicitud'], 'Status': ['Hali', '\u00C9tat', 'Estado'], 'Still to check': ['Bado kuhakikishwa', 'Reste \u00E0 v\u00E9rifier', 'Falta comprobar'],
    'identity': ['utambulisho', 'identit\u00E9', 'identidad'], 'location': ['mahali unapoishi', 'lieu de vie', 'd\u00F3nde vive'], 'bill or proof of the need': ['bili au uthibitisho wa hitaji', 'facture ou preuve du besoin', 'factura o prueba de la necesidad'],
    'Received, in prayer and review': ['Limepokelewa, linaombewa na kukaguliwa', 'Re\u00E7u, en pri\u00E8re et en examen', 'Recibida, en oraci\u00F3n y revisi\u00F3n'], 'Being reviewed': ['Linakaguliwa', 'En cours d\u2019examen', 'En revisi\u00F3n'], 'Approved, searching for help': ['Limekubaliwa, tunatafuta msaada', 'Approuv\u00E9, nous cherchons de l\u2019aide', 'Aprobada, buscamos ayuda'], 'Assigned to someone who is helping': ['Limepewa mtu anayesaidia', 'Confi\u00E9 \u00E0 quelqu\u2019un qui aide', 'Asignada a alguien que ayuda'], 'Partly met, still searching': ['Limetimizwa kwa sehemu, bado tunatafuta', 'En partie satisfait, nous cherchons encore', 'Cubierta en parte, seguimos buscando'], 'Met': ['Limetimizwa', 'Satisfait', 'Cubierta'], 'Closed': ['Limefungwa', 'Ferm\u00E9', 'Cerrada'], 'With a person on our team': ['Liko na mtu wa timu yetu', 'Avec une personne de l\u2019\u00E9quipe', 'Con una persona del equipo'], 'Waiting for you to confirm your email': ['Tunasubiri uthibitishe barua pepe yako', 'En attente de la confirmation de votre e-mail', 'Esperando que confirme su correo'],
    'Finish joining': ['Maliza kujiunga', 'Terminer l\u2019inscription', 'Terminar de unirse'],
    'Someone on our team filled out your request for you. Join (free) to send it.': ['Mtu wa timu yetu amekujazia ombi lako. Jiunge (bure) ili litumwe.', 'Quelqu\u2019un de notre \u00E9quipe a rempli votre demande. Inscrivez-vous (gratuit) pour l\u2019envoyer.', 'Alguien de nuestro equipo llen\u00F3 su solicitud. \u00DAnase (gratis) para enviarla.'],
    'This link is not valid anymore.': ['Kiungo hiki hakifanyi kazi tena.', 'Ce lien n\u2019est plus valable.', 'Este enlace ya no sirve.']
  };
  var lang = 'en', wx = {};
  try { lang = localStorage.getItem('ccNeedLang') || ''; } catch (e) {}
  function known(l) { return LANGS.some(function (x) { return x[0] === l; }); }
  if (!known(lang)) { var nl = String(navigator.language || 'en'); lang = known(nl.slice(0, 2)) && /^(sw|fr|es)/.test(nl) ? nl.slice(0, 2) : 'en'; }
  function wxLoad(l) { try { var k = JSON.parse(localStorage.getItem('ccNeedWords_' + l) || 'null'); return k && k.n === Object.keys(W).length ? k.w : null; } catch (e) { return null; } }
  if (!/^(en|sw|fr|es)$/.test(lang)) { wx = wxLoad(lang) || {}; if (!Object.keys(wx).length) lang = 'en'; }
  function L(s) { if (lang === 'en') return s; var i = { sw: 0, fr: 1, es: 2 }[lang]; return i !== undefined ? (W[s] ? W[s][i] : s) : (wx[s] || s); }
  function setLang(l, cb) {
    var go = function () { lang = l; try { localStorage.setItem('ccNeedLang', l); } catch (e) {} micLang(); cb(true); };
    if (/^(en|sw|fr|es)$/.test(l)) return go();
    var have = wxLoad(l); if (have) { wx = have; return go(); }
    var keys = Object.keys(W);
    var got = [], tries = 0, done = false, end = function (ok) { if (!done) { done = true; cb(ok); } }; /* small groups, up to 3 tries each: the free translation service limits how fast it is asked */
    (function part() {
      var some = keys.slice(got.length, got.length + 25);
      if (!some.length) {
        wx = {}; keys.forEach(function (k, i) { wx[k] = got[i]; });
        try { localStorage.setItem('ccNeedWords_' + l, JSON.stringify({ n: keys.length, w: wx })); } catch (e) {}
        done = true; return go();
      }
      var again = function () { if (++tries > 2) return end(false); setTimeout(part, 1500 * tries); };
      run('needWords', [l, some], function (r) { if (!r || !r.success || !r.words || r.words.length !== some.length) return again(); tries = 0; got = got.concat(r.words); part(); }, again);
    })();
  }
  function micLang() { window.ccMicLang = SPEAK[lang] === undefined ? '' : SPEAK[lang]; }

  /* ---------- styles (app colors: plum, cream, gold) ---------- */
  var css = document.createElement('style');
  css.textContent =
    '#mcSheet{position:fixed;inset:0;z-index:2147482000;display:none;background:#f6efe2;overflow-y:auto;-webkit-overflow-scrolling:touch;color:#2a2030;font-family:"Source Sans 3",sans-serif}' +
    '#mcSheet.on{display:block}' +
    '#mcSheet .top{position:sticky;top:0;background:#3d2b56;color:#f5efe4;padding:12px 16px;display:flex;align-items:center;gap:10px;z-index:2}' +
    '#mcSheet .top button{background:none;border:0;color:#f1d999;font:inherit;font-weight:700;font-size:1em;cursor:pointer;padding:6px 0}' +
    '#mcSheet .top b{font-family:"Cormorant Garamond",Georgia,serif;font-size:1.3em;font-weight:600}' +
    '#mcSheet .wrap{max-width:560px;margin:0 auto;padding:14px 16px 40px}' +
    '#mcSheet .verse{background:#3d2b56;color:#f5efe4;border-radius:16px;padding:14px;margin:4px 0 14px;font-family:"Cormorant Garamond",Georgia,serif;font-size:1.15em;font-style:italic;line-height:1.4}' +
    '#mcSheet .verse b{display:block;font-family:"Source Sans 3",sans-serif;font-style:normal;font-size:.62em;letter-spacing:2px;color:#f1d999;margin-top:6px;text-transform:uppercase}' +
    '#mcSheet .tabs{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin:0 0 12px}' +
    '#mcSheet .tabs button{border:1px solid #d9c9a8;background:#fffaf1;color:#3d2b56;border-radius:14px;padding:12px 6px;font:inherit;font-weight:700;font-size:.92em;cursor:pointer;min-height:52px}' +
    '#mcSheet .tabs button.on{background:#3d2b56;color:#f5efe4;border-color:#3d2b56}' +
    '#mcSheet .card{background:#fffaf1;border:1px solid #e8dcc6;border-radius:18px;padding:16px;margin:0 0 14px}' +
    '#mcSheet h3{font-family:"Cormorant Garamond",Georgia,serif;font-size:1.5em;margin:0 0 6px;color:#3d2b56}' +
    '#mcSheet .hint{font-size:.88em;color:#6b5c78;line-height:1.45}' +
    '#mcSheet label{display:block;font-weight:700;font-size:.92em;color:#3d2b56;margin:12px 0 4px}' +
    '#mcSheet input[type=text],#mcSheet input[type=email],#mcSheet input[type=tel],#mcSheet input[type=number],#mcSheet input[type=date],#mcSheet select,#mcSheet textarea{width:100%;box-sizing:border-box;border:1px solid #e0d4bd;border-radius:12px;padding:11px;font:inherit;font-size:16px;background:#fff;color:#2a2030}' +
    '#mcSheet textarea{min-height:76px;resize:vertical}' +
    '#mcSheet .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
    '#mcSheet .chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}' +
    '#mcSheet .chips button{border:1px solid #d9c9a8;background:#fff;border-radius:999px;padding:9px 14px;font:inherit;font-size:.92em;cursor:pointer;color:#3d2b56}' +
    '#mcSheet .chips button.on{background:#3d2b56;color:#fff;border-color:#3d2b56}' +
    '#mcSheet .agree{display:flex;gap:10px;align-items:flex-start;margin:14px 0 4px;font-size:.88em;line-height:1.45;color:#3d2b56}' +
    '#mcSheet .agree input{margin-top:3px;width:20px;height:20px;flex:none}' +
    '#mcSheet .go{width:100%;border:0;border-radius:999px;padding:15px;margin-top:14px;font:inherit;font-weight:700;font-size:1.05em;background:linear-gradient(135deg,#f1d999,#c9a961);color:#2a2040;cursor:pointer}' +
    '#mcSheet .out{margin-top:10px;font-weight:700;color:#3d2b56;line-height:1.45}' +
    '#mcSheet .stats{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:6px 0 12px}' +
    '#mcSheet .stats div{background:#3d2b56;color:#f5efe4;border-radius:14px;padding:12px 6px;text-align:center}' +
    '#mcSheet .stats b{display:block;font-size:1.7em;font-family:"Cormorant Garamond",Georgia,serif;color:#f1d999}' +
    '#mcSheet .stats span{font-size:.75em;letter-spacing:1px;text-transform:uppercase}' +
    '#mcSheet table{width:100%;border-collapse:collapse;font-size:.92em}' +
    '#mcSheet td,#mcSheet th{padding:8px 6px;border-bottom:1px solid #eadfca;text-align:left}' +
    '#mcSheet th{color:#3d2b56;font-size:.78em;letter-spacing:1px;text-transform:uppercase}' +
    '#mcSheet .need{border:1px solid #e8dcc6;border-radius:14px;padding:12px;margin-top:10px;background:#fff;color:#2a2030;font-size:1rem;line-height:1.45}' +
    '#mcSheet ul.how{padding-left:18px;margin:6px 0 0;line-height:1.5;font-size:.92em}' +
    '#mcSheet .join{background:#f6efe2;border:1px solid #d9c9a8;border-radius:14px;padding:14px;font-weight:400}' +
    '#mcSheet .join h4{margin:0 0 6px;font-size:1.15em;color:#3d2b56}#mcSheet .join p{margin:6px 0;line-height:1.45}#mcSheet #mjMsg{font-weight:700;margin-top:10px}' +
    '#mcSheet input[type=password]{width:100%;box-sizing:border-box;border:1px solid #e0d4bd;border-radius:12px;padding:11px;font:inherit;font-size:16px;background:#fff;color:#2a2030}' +
    '#mcSheet .lnk{background:none;border:0;padding:8px 0;font:inherit;font-weight:700;color:#7a5a1f;text-decoration:underline;cursor:pointer}' +
    '#mcSheet .warn{background:#fdecea;border:1px solid #f1b8b0;border-radius:12px;padding:10px;margin-top:10px;font-size:.9em;color:#7a2418}' +
    '#mcSheet [hidden]{display:none!important}#mcSheet .langbar select{font-size:1.05em;font-weight:700}#mcSheet .langbar label{margin-top:0}' +
    '#mcSheet .way{display:block;width:100%;text-align:start;border:1px solid #d9c9a8;background:#fff;border-radius:16px;padding:16px;margin-top:10px;font:inherit;font-weight:700;font-size:1.08em;color:#3d2b56;cursor:pointer}#mcSheet .way[data-w=easy]{background:#3d2b56;color:#fff}' +
    '#mcSheet .golink{display:block;box-sizing:border-box;text-align:center;text-decoration:none}' +
    '#mcSheet .ask,#mcSheet .askhelp,#mcSheet .prog,#mcSheet .nav,#mcSheet .easyonly{display:none}#mcSheet .easy .fullonly,#mcSheet .easy .q{display:none}#mcSheet .easy .q.on{display:block}' +
    '#mcSheet .easy .ask{display:block;font-family:"Cormorant Garamond",Georgia,serif;font-size:1.75em;line-height:1.15;margin:16px 0 6px;color:#3d2b56}#mcSheet .easy .askhelp{display:block;margin:0 0 8px;line-height:1.45}#mcSheet .easy .easyonly{display:block}' +
    '#mcSheet .easy .prog{display:block;height:8px;border-radius:8px;background:#eadfca;margin:14px 0 0;overflow:hidden}#mcSheet .easy .prog i{display:block;height:100%;background:#c9a961}' +
    '#mcSheet .easy input,#mcSheet .easy textarea{font-size:18px}#mcSheet .easy .chips{display:grid;grid-template-columns:1fr 1fr}#mcSheet .easy .chips button{border-radius:16px;padding:14px 8px;font-size:1em;font-weight:700}#mcSheet .chips .ic{margin-inline-end:6px}#mcSheet .easy .chips .ic{display:block;font-size:1.7em;margin:0}' +
    '#mcSheet .easy .nav{display:flex;gap:8px;margin-top:20px}#mcSheet .nav button{flex:1;border:1px solid #d9c9a8;background:#fff;color:#3d2b56;border-radius:999px;padding:15px 6px;font:inherit;font-weight:700;cursor:pointer}#mcSheet .nav #mnNext{flex:1.6;background:#3d2b56;color:#fff}' +
    '#mcSheet #mnMode,#mcSheet #mnVoiceDel{display:block;margin:6px auto 0}#mcSheet .sentok #mnMode{display:none}' +
    '#mcSheet .voice{margin-top:12px}#mcSheet #mnRec{width:100%;border:2px solid #3d2b56;background:#fff;color:#3d2b56;border-radius:999px;padding:14px;font:inherit;font-weight:700;font-size:1.05em;cursor:pointer}#mcSheet audio{width:100%;margin-top:8px}#mcSheet .hear{border:1px solid #d9c9a8;background:#fff;border-radius:999px;padding:6px 12px;font:600 14px "Source Sans 3",sans-serif;color:#3d2b56;cursor:pointer;vertical-align:middle}' +
    '#mcSheet .sum{display:grid;grid-template-columns:1fr auto;width:100%;text-align:start;background:#fff;border:0;border-bottom:1px solid #eadfca;padding:10px 4px;font:inherit;color:#2a2030;cursor:pointer}#mcSheet .sum small{grid-column:1/3;color:#6b5c78}#mcSheet .sum span{overflow-wrap:anywhere}#mcSheet .sum i{font-style:normal;font-weight:700;color:#7a5a1f;text-decoration:underline}' +
    '#mcSheet .sentok .nav,#mcSheet .sentok .presend,#mcSheet .sentok #mnSum,#mcSheet .sentok .prog,#mcSheet .sentok #mnMode,#mcSheet .sentok .ask{display:none!important}' +
    '#mcTicker{margin:14px 0 0;max-width:520px;border-radius:14px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.25);overflow:hidden;cursor:pointer}' +
    '#mcTicker .lab{font-size:.68em;letter-spacing:2px;text-transform:uppercase;color:#f1d999;font-weight:700;padding:8px 12px 0}' +
    '#mcTicker .run{white-space:nowrap;overflow:hidden;padding:4px 0 9px}' +
    '#mcTicker .run span{display:inline-block;padding-left:100%;animation:mcScroll 28s linear infinite;font-size:.9em;color:#fff}' +
    '@keyframes mcScroll{from{transform:translateX(0)}to{transform:translateX(-100%)}}' +
    '@media (prefers-reduced-motion: reduce){#mcTicker .run span{animation:none;padding-left:12px;white-space:normal}#mcSheet #mnRec.rec{animation:none}}';
  css.textContent += /* v5 screens */
    '#mcSheet .wrap{padding-top:0}#mcSheet .verse{margin:0 -16px 0;border-radius:0 0 26px 26px;min-height:210px;box-sizing:border-box;padding:22px 20px 44px;display:flex;flex-direction:column;justify-content:flex-end;background-color:#3d2b56;background-size:cover;background-position:center;font-size:1.3em;text-shadow:0 1px 8px rgba(0,0,0,.55)}' +
    '#mcSheet .tabs{position:relative;margin:-28px 0 16px;background:#fffaf1;border-radius:18px;padding:5px;gap:4px;box-shadow:0 8px 24px rgba(61,43,86,.2)}#mcSheet .tabs button{border:0;background:none;min-height:50px;line-height:1.15}#mcSheet .tabs button.on{background:#3d2b56}' +
    '#mcSheet.steps .verse{display:none}#mcSheet.steps .tabs{margin-top:12px}' +
    '#mcSheet .card{border:0;border-radius:22px;padding:18px;box-shadow:0 4px 18px rgba(61,43,86,.09)}#mcSheet h3{font-size:1.75em;line-height:1.15}' +
    '#mcSheet button:focus-visible,#mcSheet a:focus-visible,#mcSheet .upin:focus-visible+.lnk,#mcSheet input:focus,#mcSheet textarea:focus,#mcSheet select:focus{outline:3px solid #c9a961;outline-offset:1px}' +
    '#mcSheet .way{display:flex;align-items:center;gap:14px;border-radius:18px;padding:14px;border:1px solid #eadfca;line-height:1.25}#mcSheet .way .wi{flex:none;width:48px;height:48px;border-radius:14px;background:#f6efe2;display:grid;place-items:center;font-size:1.4em}#mcSheet .way .go2{margin-inline-start:auto;font-size:1.6em;color:#c9a961}#mcSheet [dir=rtl] .go2{transform:scaleX(-1)}#mcSheet .way[data-w=easy] .wi{background:rgba(255,255,255,.16)}' +
    '#mcSheet #mnType,#mcSheet #mhTypes{display:grid;grid-template-columns:1fr 1fr;gap:10px}#mcSheet .chips button.ph,#mcSheet .easy .chips button.ph{position:relative;height:104px;border:0;border-radius:18px;padding:0;overflow:hidden;background-color:#3d2b56;background-size:cover;background-position:center;color:#fff}' +
    '#mcSheet .ph .tx{position:absolute;inset:0;display:flex;align-items:flex-end;padding:10px 12px;font-weight:700;font-size:1.05em;line-height:1.15;text-align:start;background:linear-gradient(180deg,rgba(43,28,66,.05) 20%,rgba(43,28,66,.88));text-shadow:0 1px 4px rgba(0,0,0,.6)}#mcSheet .chips .ph .ic{display:none}' +
    '#mcSheet .chips button.ph.on{box-shadow:0 0 0 4px #c9a961}#mcSheet .chips button.ph.on::after{content:"\\2713";position:absolute;top:8px;inset-inline-end:8px;width:28px;height:28px;border-radius:50%;background:#c9a961;color:#2a2040;font-weight:700;display:grid;place-items:center;z-index:1}' +
    '#mcSheet #mhWays{display:grid;grid-template-columns:1fr 1fr;gap:10px}#mcSheet #mhWays button{border-radius:16px;padding:14px 10px;font-weight:700;text-align:start;display:flex;align-items:center;gap:8px;line-height:1.2}#mcSheet #mhWays .ic{font-size:1.4em;margin:0}' +
    '#mcSheet .qpic,#mcSheet .count{display:none}#mcSheet .easy .qpic{display:block;height:150px;border-radius:18px;background-color:#3d2b56;background-size:cover;background-position:center;margin-top:12px}#mcSheet .easy .count{display:block;text-align:end;font-weight:700;color:#7a5a1f;font-size:.9em;margin-top:6px}#mcSheet .sentok .qpic,#mcSheet .sentok .count{display:none!important}' +
    '#mcSheet label.upl{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:110px;border:2px dashed #c9a961;border-radius:18px;background:#fff;cursor:pointer;margin:4px 0 0;padding:14px;font-size:1em;text-align:center}#mcSheet .upl .pv{display:none;width:100%;height:220px;background:#f6efe2 center/contain no-repeat;border-radius:12px}#mcSheet .upl.has .pv{display:block}#mcSheet .upl.has{border-style:solid}#mcSheet .upin{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}' +
    '#mcSheet .stats div{border-radius:18px;padding:14px 6px}#mcSheet .stats b{font-size:2.1em;line-height:1;font-variant-numeric:lining-nums}#mcSheet .stats span{letter-spacing:.5px}' +
    '#mcSheet .kinds{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:6px}#mcSheet .kind{height:92px;border-radius:18px;background-color:#3d2b56;background-size:cover;background-position:center;position:relative;overflow:hidden;color:#fff;display:flex;flex-direction:column;justify-content:flex-end;padding:10px 12px;box-sizing:border-box;text-shadow:0 1px 4px rgba(0,0,0,.7);line-height:1.2;font-size:1rem}#mcSheet .kind::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(43,28,66,.1),rgba(43,28,66,.88))}#mcSheet .kind>*{position:relative}#mcSheet .kind span{font-size:.88em}' +
    '#mcSheet .need{padding:0;border:0;border-radius:22px;overflow:hidden;box-shadow:0 4px 18px rgba(61,43,86,.14);margin-top:16px}#mcSheet .npic{height:140px;background-color:#3d2b56;background-size:cover;background-position:center;position:relative;display:flex;align-items:flex-end;padding:12px 16px;box-sizing:border-box}#mcSheet .npic::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(43,28,66,.05) 30%,rgba(43,28,66,.85))}#mcSheet .npic b{position:relative;color:#fff;font:600 1.6em "Cormorant Garamond",Georgia,serif;text-shadow:0 1px 6px rgba(0,0,0,.6)}' +
    '#mcSheet .st{display:inline-block;border-radius:999px;padding:4px 12px;font-weight:700;font-size:.82rem}#mcSheet .npic .st{position:absolute;top:12px;inset-inline-end:12px}#mcSheet .s1{background:#f1d999;color:#3a2a10}#mcSheet .s2{background:#dbe7fb;color:#1f3b6b}#mcSheet .s3{background:#d9efd6;color:#1f5130}' +
    '#mcSheet .nin{padding:14px 16px 16px}#mcSheet .nin .amt{font-size:1.6em;font-weight:700;color:#3d2b56;line-height:1.1}#mcSheet .who{margin-top:8px}#mcSheet .chk{margin-top:4px;color:#6b5c78;font-size:.92em}#mcSheet .chk.ok{color:#2f6b3f;font-weight:700}#mcSheet .bar{height:8px;border-radius:8px;background:#eadfca;overflow:hidden;margin:10px 0 4px}#mcSheet .bar i{display:block;height:100%;background:#c9a961}' +
    '#mcSheet .ican{width:100%;border:0;border-radius:999px;background:#3d2b56;color:#fff;font:inherit;font-weight:700;padding:13px;margin-top:12px;cursor:pointer}' +
    '#mcSheet .mreq{display:flex;gap:12px;padding:12px 0;border-top:1px solid #eadfca;line-height:1.45}#mcSheet .mp{flex:none;width:64px;height:64px;border-radius:14px;background:#3d2b56 center/cover}' +
    '#mcSheet .way.first{background:#3d2b56;color:#fff;padding:20px 14px;font-size:1.2em}#mcSheet .way.first .wi{background:#c9a961}#mcSheet .way[data-w=easy]{background:#fff;color:#3d2b56}#mcSheet .way[data-w=easy] .wi{background:#f6efe2}#mcSheet #mnHowBox video{display:block;width:100%;max-height:78vh;border-radius:18px;background:#3d2b56;margin-top:10px}#mcSheet #mnWays{display:block;margin:0 auto}' +
    '#mcSheet .talk .qpic{display:none}#mcSheet .talk [data-q=what].on{display:flex;flex-direction:column}#mcSheet .talk [data-q=what] .voice{order:1;margin:14px 0 6px}#mcSheet .talk [data-q=what] label,#mcSheet .talk [data-q=what] textarea{order:2}#mcSheet .talk #mnRec{background:#3d2b56;color:#fff;padding:24px 14px;font-size:1.3em}#mcSheet #mnRec.rec{background:#b3261e!important;border-color:#b3261e;color:#fff;animation:mcRec 1.2s ease-in-out infinite}@keyframes mcRec{50%{box-shadow:0 0 0 10px rgba(179,38,30,.2)}}#mcSheet .saybox{background:#f6efe2;border-radius:16px;padding:14px 16px;line-height:1.5}#mcSheet .saybox ol{margin:6px 0 0;padding-inline-start:22px}#mcSheet .saybox li{font-size:1.1em;font-weight:700;color:#3d2b56;margin:4px 0}#mcSheet .sentok #mnWays{display:none}' +
    '#mcSheet ul.how li{margin-bottom:8px}#mcSheet .credit{text-align:center;font-size:.8em;color:#6b5c78}' +
    '#mcSheet.steps #mnMine{display:none}#mcSheet #mnIntro h3{margin-top:18px}#mcSheet .sum{background:none}' +
    '@media(max-width:350px){#mcSheet #mhWays{grid-template-columns:1fr}}';
  document.head.appendChild(css);

  /* ---------- keep what they typed (Dec 25 2026) ----------
   * Leaving for Messenger, a phone Back tap, switching tabs or a page reload used to empty the form.
   * Answers are now kept on THIS phone only (7 days), put back when the form opens, and erased once sent. */
  var DKEY = 'ccNeedDraft', DDAYS = 7;
  function draftAll() { try { return JSON.parse(localStorage.getItem(DKEY) || '{}') || {}; } catch (e) { return {}; } }
  function draftSave() {
    var body = $('mcBody'); if (!body || (tab !== 'need' && tab !== 'help')) return;
    var d = { at: Date.now(), f: {}, c: {} }, any = false;
    Array.prototype.forEach.call(body.querySelectorAll('input[id],textarea[id],select[id]'), function (e) {
      if (e.type === 'file' || e.type === 'password' || /^mj|^mnLang$/.test(e.id)) return; /* never keep passwords or sign-up details */
      if (e.type === 'checkbox') { d.f[e.id] = e.checked; if (e.checked) any = true; return; }
      d.f[e.id] = e.value; if (String(e.value).trim()) any = true;
    });
    Array.prototype.forEach.call(body.querySelectorAll('.chips[id]'), function (b) { d.c[b.id] = picked(b.id); if (d.c[b.id].length) any = true; });
    var all = draftAll(); if (any) all[tab] = d; else delete all[tab];
    try { localStorage.setItem(DKEY, JSON.stringify(all)); } catch (e) {}
  }
  function draftClear(t) { var all = draftAll(); delete all[t]; try { localStorage.setItem(DKEY, JSON.stringify(all)); } catch (e) {} }
  function draftRestore() {
    var d = draftAll()[tab]; if (!d) return;
    if (Date.now() - d.at > DDAYS * 864e5) { draftClear(tab); return; }
    Object.keys(d.f || {}).forEach(function (id) { var e = $(id); if (!e) return; if (e.type === 'checkbox') e.checked = !!d.f[id]; else if (d.f[id]) e.value = d.f[id]; });
    Object.keys(d.c || {}).forEach(function (id) { var box = $(id); if (!box) return; Array.prototype.forEach.call(box.querySelectorAll('button'), function (b) { if (d.c[id].indexOf(b.getAttribute('data-v')) !== -1) b.classList.add('on'); }); });
  }

  /* ---------- the sheet ---------- */
  var tab = 'need', board = null, sent = {}, touched = false; /* touched: a blank form that was only opened must never erase saved answers */
  /* ---------- pictures (v5): one fitting photo for each kind of need, each tab and each question (Unsplash, free license) ---------- */
  var PIC = { 'Medical': '1536064479547-7ee40b74b807', 'Rent / housing': '1722487631997-cf1e0f92c2c4', 'Food': '1652262968340-b735524f9ae4', 'Utilities': '1763054759391-555f919e814b', 'School fees': '1503676260728-1c00da094a0b', 'Transport': '1641309664023-52a016965404', 'Loan / debt': '1611125832047-1d7ad1e8e48f', 'Funeral': '1523410917710-7a38d46c03a9', 'Work / income': '1612353318597-702ae55258cb', 'Other': '1447619297994-b829cc1ab44a',
    need: '1623241461978-668ede250064', help: '1651372381086-9861c9c81db5', board: '1511632765486-a01980e01a18',
    where: '1529003532648-93cc0f57b7eb', what: '1576560665905-28b4d4ea3380', amount: '1611125832047-1d7ad1e8e48f', due: '1494548162494-384bba4ab999', me: '1592598015799-35c84b09394c', work: '1612353318597-702ae55258cb', send: '1542323228-002ac256e7b8' };
  function pic(k, w, h) { return 'background-image:url(https://images.unsplash.com/photo-' + (PIC[k] || PIC.Other) + '?auto=format&fit=crop&q=70&w=' + w + '&h=' + h + ')'; }
  function chips(id, list, multi, icons) {
    return '<div class="chips" id="' + id + '" data-multi="' + (multi ? 1 : 0) + '">' + list.map(function (t) { return '<button type="button" data-v="' + esc(t) + '"' + (PIC[t] ? ' class="ph" style="' + pic(t, 400, 260) + '"' : '') + '>' + (icons ? '<span class="ic" aria-hidden="true">' + (icons[t] || '') + '</span>' : '') + '<span class="tx">' + esc(tab === 'need' ? L(t) : t) + '</span></button>'; }).join('') + '</div>';
  }
  function picked(id) { return Array.prototype.map.call(document.querySelectorAll('#' + id + ' button.on'), function (b) { return b.getAttribute('data-v'); }); }
  function wireChips(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.chips'), function (box) {
      box.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (box.getAttribute('data-multi') !== '1') Array.prototype.forEach.call(box.querySelectorAll('button'), function (x) { if (x !== b) x.classList.remove('on'); });
        b.classList.toggle('on');
      });
    });
  }
  function contactFields(pfx) {
    var u = user() || {};
    return '<label for="' + pfx + 'Name">Your name</label><input type="text" id="' + pfx + 'Name" autocomplete="name" value="' + esc(u.name || '') + '">' +
      '<div class="two"><div><label for="' + pfx + 'Email">Email</label><input type="email" id="' + pfx + 'Email" autocomplete="email" value="' + esc(u.email || '') + '"></div>' +
      '<div><label for="' + pfx + 'Phone">Phone / WhatsApp</label><input type="tel" id="' + pfx + 'Phone" autocomplete="tel"></div></div>' +
      '<div class="two"><div><label for="' + pfx + 'Country">Country</label><input type="text" id="' + pfx + 'Country" autocomplete="country-name"></div>' +
      '<div><label for="' + pfx + 'City">City / State / County</label><input type="text" id="' + pfx + 'City"></div></div>';
  }
  function row(id, label, input) { return '<label for="' + id + '">' + esc(L(label)) + '</label>' + input; }
  function q(name, ask, inner, help) { return '<section class="q" data-q="' + name + '">' + (PIC[name] || name === 'payee' ? '<div class="qpic" style="' + pic(name, 800, 300) + '"></div>' : '') + (ask ? '<h4 class="ask">' + esc(L(ask)) + ' <button type="button" class="hear" hidden>\uD83D\uDD0A ' + esc(L('Listen')) + '</button></h4>' : '') + (help ? '<p class="askhelp">' + esc(L(help)) + '</p>' : '') + inner + '</section>'; }
  var ICON = { 'Medical': '\uD83C\uDFE5', 'Rent / housing': '\uD83C\uDFE0', 'Food': '\uD83C\uDF5A', 'Utilities': '\uD83D\uDCA1', 'School fees': '\uD83C\uDF92', 'Transport': '\uD83D\uDE8C', 'Loan / debt': '\uD83D\uDCB3', 'Funeral': '\uD83D\uDD4A\uFE0F', 'Work / income': '\uD83D\uDD28', 'Other': '\u2795' };
  /* country name (as people type it) -> its currency, so nobody has to know the code */
  var COUNTRY = { 'Kenya': 'KES', 'Uganda': 'UGX', 'Tanzania': 'TZS', 'Rwanda': 'RWF', 'Burundi': 'BIF', 'Ethiopia': 'ETB', 'Somalia': 'SOS', 'South Sudan': 'SSP', 'DR Congo': 'CDF', 'Congo': 'XAF', 'Cameroon': 'XAF', 'Gabon': 'XAF', 'Chad': 'XAF', 'Nigeria': 'NGN', 'Ghana': 'GHS', 'Togo': 'XOF', 'Benin': 'XOF', 'Senegal': 'XOF', 'Mali': 'XOF', 'Niger': 'XOF', 'Burkina Faso': 'XOF', 'C\u00F4te d\u2019Ivoire': 'XOF', 'Guinea': 'GNF', 'Liberia': 'LRD', 'Sierra Leone': 'SLE', 'Gambia': 'GMD', 'Zambia': 'ZMW', 'Zimbabwe': 'USD', 'Malawi': 'MWK', 'Mozambique': 'MZN', 'Madagascar': 'MGA', 'Botswana': 'BWP', 'Namibia': 'NAD', 'South Africa': 'ZAR', 'Angola': 'AOA', 'Egypt': 'EGP', 'Morocco': 'MAD', 'Sudan': 'SDG', 'United States': 'USD', 'Canada': 'CAD', 'United Kingdom': 'GBP', 'France': 'EUR', 'Belgium': 'EUR', 'Germany': 'EUR', 'Spain': 'EUR', 'Italy': 'EUR', 'Portugal': 'EUR', 'Haiti': 'HTG', 'Jamaica': 'JMD', 'Dominican Republic': 'DOP', 'Trinidad and Tobago': 'TTD', 'Mexico': 'MXN', 'Guatemala': 'GTQ', 'Honduras': 'HNL', 'El Salvador': 'USD', 'Colombia': 'COP', 'Venezuela': 'VES', 'Peru': 'PEN', 'Ecuador': 'USD', 'Brazil': 'BRL', 'Argentina': 'ARS', 'India': 'INR', 'Pakistan': 'PKR', 'Bangladesh': 'BDT', 'Nepal': 'NPR', 'Sri Lanka': 'LKR', 'Philippines': 'PHP', 'China': 'CNY', 'Australia': 'AUD' };
  function curOf(c) { c = String(c || '').trim().toLowerCase(); var hit = ''; Object.keys(COUNTRY).forEach(function (k) { if (k.toLowerCase() === c) hit = COUNTRY[k]; }); return hit || { 'usa': 'USD', 'us': 'USD', 'uk': 'GBP', 'drc': 'CDF', 'ivory coast': 'XOF' }[c] || ''; }
  function langBar() {
    return '<div class="langbar"><label for="mnLang">\uD83C\uDF10 ' + esc(L('Choose your language')) + '</label><select id="mnLang">' + LANGS.map(function (l) { return '<option value="' + l[0] + '"' + (l[0] === lang ? ' selected' : '') + '>' + esc(l[1]) + '</option>'; }).join('') + '</select>' +
      (/^(en|sw|fr|es)$/.test(lang) ? '' : '<p class="hint">' + esc(L('This language was translated by a computer. Some words may be wrong.')) + '</p>') + '<div id="mnLangMsg" class="hint" role="status"></div></div>';
  }
  function intro() {
    return '<div data-illo="1" class="card" id="mnIntro">' + langBar() + '<h3>' + esc(L('How do you want to do this?')) + '</h3>' +
      '<button type="button" class="way first" data-w="talk"><span class="wi" aria-hidden="true">\uD83C\uDFA4</span><span>' + esc(L('Just talk to us (easiest)')) + '</span><span class="go2" aria-hidden="true">\u203A</span></button>' +
      '<button type="button" class="way" id="mnHow" hidden><span class="wi" aria-hidden="true">\u25B6\uFE0F</span><span>' + esc(L('Watch how to do it (1 minute)')) + '</span><span class="go2" aria-hidden="true">\u203A</span></button><div id="mnHowBox" hidden></div>' +
      '<button type="button" class="way" data-w="easy"><span class="wi" aria-hidden="true">\uD83D\uDC47</span><span>' + esc(L('One question at a time')) + '</span><span class="go2" aria-hidden="true">\u203A</span></button>' +
      '<button type="button" class="way" data-w="full"><span class="wi" aria-hidden="true">\uD83D\uDCC4</span><span>' + esc(L('See the whole form')) + '</span><span class="go2" aria-hidden="true">\u203A</span></button>' +
      '<button type="button" class="way" data-w="help"><span class="wi" aria-hidden="true">\uD83E\uDD1D</span><span>' + esc(L('I need someone to help me fill it out')) + '</span><span class="go2" aria-hidden="true">\u203A</span></button>' +
      '<div id="mnAskHelp" hidden><p>' + esc(L('You can hand this phone to someone you trust, or a person on our team can fill it out for you. Send us these five things in a message:')) + '</p><ol>' +
      ['Your name and email', 'Your country and town', 'What you need', 'How much money, and by what date', 'Who must be paid'].map(function (x) { return '<li>' + esc(L(x)) + '</li>'; }).join('') + '</ol><a class="go golink" href="../chat.html">' + esc(L('Message our team')) + '</a></div>' +
      '<p class="hint">' + esc(L('You can write in your own language. We translate it for our team.')) + ' ' + esc(L('Your answers stay on this phone while you type. You can stop and come back.')) + '</p></div>';
  }
  function needForm() {
    var u = user() || {}, T = function (s) { return esc(L(s)); };
    var txt = function (id, extra) { return '<input type="text" id="' + id + '"' + (extra || '') + '>'; }, num = function (id, extra) { return '<input type="number" id="' + id + '" inputmode="decimal" min="0" step="any"' + (extra || '') + '>'; };
    return '<div id="mnMine"></div>' + (mode ? '' : intro()) + '<div data-illo="1" class="card' + (mode === 'easy' ? ' easy' : '') + (talk ? ' talk' : '') + '" id="mnCard"' + (mode ? '' : ' hidden') + '>' + (mode ? langBar() : '') +
      '<div class="prog"><i></i></div><div class="count" id="mnCount"></div><div class="fullonly"><h3>' + T('I have a need') + '</h3>' +
      '<div class="hint">' + T('Tell us exactly what is needed so we can pray, look for help where you live, and, when we can, pay the bill straight to the provider. Only the Community Covenant team sees these answers. The public board never shows your name, contact details or story.') + '</div>' +
      '<div class="hint" style="margin-top:8px">' + T('Before you can receive help, the team must check who you are, where you live, and the bill or other proof of the need. When help comes, we pay the provider directly when possible, or ask for the receipt. Please do not upload a picture of your ID here.') + '</div>' +
      '<div class="hint" style="margin-top:8px"><b>' + T('Fill this out first. When you press Send, you will join Community Covenant (free) or sign in, so we can email you a status update every day.') + '</b> ' + T('Your answers stay on this phone while you type. You can stop and come back.') + '</div></div>' +
      q('where', 'Where do you live?', row('mnCountry', 'Country', txt('mnCountry', ' autocomplete="country-name" list="mnCountries"')) + '<datalist id="mnCountries">' + Object.keys(COUNTRY).sort().map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>' + row('mnCity', 'City / State / County', txt('mnCity'))) +
      q('type', 'What do you need help with?', '<label class="fullonly">' + T('What kind of need?') + '</label>' + chips('mnType', TYPES, false, ICON)) +
      q('what', talk ? 'Tap the button and talk' : 'Tell us what happened', (talk ? '<div class="saybox"><b>' + T('Tell us these things, in any language:') + '</b><ol>' + ['What you need', 'How much money, and by what date', 'Who must be paid', 'Your country and town'].map(function (x) { return '<li>' + T(x) + '</li>'; }).join('') + '</ol>' + (/FBAN|FBAV|FB_IAB|Messenger|Instagram/i.test(navigator.userAgent) ? '<p class="hint">' + T('If the microphone does not open, tap the three dots at the top and choose "Open in Chrome" or "Open in browser".') + '</p>' : '') + '</div>' : '') + row('mnWhat', talk ? 'Or write it here' : 'What exactly is needed?', '<textarea id="mnWhat" placeholder="' + T('Example: my mum needs treatment at the county hospital') + '"></textarea>') +
        '<div class="voice"><button type="button" id="mnRec">\uD83C\uDFA4 ' + T('Record my voice') + '</button><input type="file" id="mnVoiceFile" accept="audio/*" hidden><div id="mnVoice" role="status"></div></div>', talk ? '' : 'Write a few words, or record your voice. Use any language.') +
      q('amount', 'How much money is needed?', '<div class="two"><div>' + row('mnCur', 'Currency', txt('mnCur', ' placeholder="KES, USD, NGN\u2026" maxlength="8"')) + '</div><div>' + row('mnAmt', 'Exact amount', num('mnAmt')) + '</div></div>') +
      q('usd', '', row('mnUsd', 'About how much in US dollars? (if you know)', num('mnUsd'))) +
      q('due', 'When must it be paid?', row('mnDue', 'When is it due?', '<input type="date" id="mnDue">')) +
      q('extra', '', '<label>' + T('Will it grow if it isn\u2019t paid? (late fees, interest, daily hospital charges)') + '</label>' + chips('mnGrows', ['Yes', 'No', 'Not sure'], false) + row('mnGrowsHow', 'If yes, how much and how often?', txt('mnGrowsHow')) +
        '<div class="two"><div>' + row('mnHouse', 'People in your household', '<input type="number" id="mnHouse" inputmode="numeric" min="1">') + '</div><div>' + row('mnIncome', 'Monthly income (any)', txt('mnIncome', ' placeholder="' + T('0 is okay') + '"')) + '</div></div>' +
        row('mnAsked', 'Who have you already asked? (family, church, chama, government or health programs)', '<textarea id="mnAsked"></textarea>')) +
      q('payee', 'Who must be paid?', row('mnPayee', 'Who would be paid? (hospital, landlord, school, lender)', txt('mnPayee')) + row('mnProof', 'Photo of the bill, invoice or notice', '<label class="upl" for="mnProof" id="mnUp"><span class="pv"></span><b>\uD83D\uDCF7 ' + T('Add a photo of the bill') + '</b></label><input type="file" id="mnProof" accept="image/*" class="upin"><button type="button" class="lnk" id="mnUpDel" hidden>' + T('Remove photo') + '</button>')) +
      q('me', 'Who are you?', row('mnName', 'Your name', '<input type="text" id="mnName" autocomplete="name" value="' + esc(u.name || '') + '">') + row('mnEmail', 'Email', '<input type="email" id="mnEmail" autocomplete="email" autocapitalize="none" value="' + esc(u.email || '') + '">') + row('mnPhone', 'Phone / WhatsApp', '<input type="tel" id="mnPhone" autocomplete="tel">'), 'We send news about your request to this email.') +
      q('work', 'Work and prayer', row('mnJob', 'Do you work? What do you do?', txt('mnJob')) + row('mnSkills', 'What work can you do? (so we can look for income for you)', txt('mnSkills', ' placeholder="' + T('Example: cooking, hair, driving, teaching') + '"')) + row('mnPrayer', 'What should we pray for?', '<textarea id="mnPrayer"></textarea>'), 'You can skip this. It helps us look for work for you and pray with you.') +
      q('send', 'Check and send', '<div id="mnSum"></div><div class="presend"><p class="easyonly hint">' + T('Before you can receive help, the team must check who you are, where you live, and the bill or other proof of the need. When help comes, we pay the provider directly when possible, or ask for the receipt. Please do not upload a picture of your ID here.') + '</p>' +
        '<label class="agree"><input type="checkbox" id="mnAgree"><span>' + T('I understand: the team prays first, reviews every need, checks my identity, my location and proof of the need before any help is given, and pays the provider directly when possible. Help depends on what God provides through the members and is not promised. The team may also point me to help where I live.') + '</span></label>' +
        '<label class="agree"><input type="checkbox" id="mnBoard"><span><b>' + T('Show my need on the public board.') + '</b> ' + T('People will see a random screen name (like Lily-4821), my age range (like 30s), my country only, the type of need and the amount. Never my name or my town. If you leave this empty, only the count goes up.') + '</span></label></div>' +
        '<button type="button" class="go" id="mnGo">' + T('Send my need to the team') + '</button><div class="out" id="mnOut" role="status"></div>') +
      '<div class="nav"><button type="button" id="mnBack">\u2039 ' + T('Back') + '</button><button type="button" id="mnSkip">' + T('Skip') + '</button><button type="button" id="mnNext">' + T('Next') + ' \u203A</button></div><div id="mnStepMsg" class="out" role="status"></div>' +
      '<button type="button" class="lnk" id="mnMode">' + T(mode === 'easy' && !talk ? 'See the whole form' : 'One question at a time') + '</button><button type="button" class="lnk" id="mnWays">' + T('How do you want to do this?') + '</button></div>';
  }

  /* ---------- easy way: the same form, one question on the screen at a time ---------- */
  var mode = '', step = 0, voice = '', talk = false, ALL = ['where', 'type', 'what', 'amount', 'due', 'payee', 'me', 'work', 'send'], TALK = ['type', 'what', 'me', 'send'], STEPS = ALL, CANSKIP = { where: 1, amount: 1, due: 1, payee: 1, work: 1 };
  function useMode(m) { talk = m === 'talk'; mode = talk ? 'easy' : m; STEPS = talk ? TALK : ALL; }
  function goStep(name) { if (mode !== 'easy') return; var i = STEPS.indexOf(name); if (i >= 0) { step = i; showStep(); } }
  function showStep() {
    var card = $('mnCard'); if (!card || mode !== 'easy') return; var name = STEPS[step];
    try { localStorage.setItem('ccNeedStep', String(step)); } catch (e) {}
    Array.prototype.forEach.call(card.querySelectorAll('.q'), function (s) { s.classList.toggle('on', s.getAttribute('data-q') === name); });
    card.querySelector('.prog i').style.width = Math.round((step + 1) / STEPS.length * 100) + '%';
    $('mnBack').style.visibility = step ? '' : 'hidden'; $('mnSkip').style.display = CANSKIP[name] ? '' : 'none'; $('mnNext').style.display = name === 'send' ? 'none' : ''; $('mnStepMsg').textContent = '';
    if (name === 'amount' && !v('mnCur')) $('mnCur').value = curOf(v('mnCountry'));
    if (name === 'send') summary();
    $('mnCount').textContent = (step + 1) + ' / ' + STEPS.length;
    if (name === 'payee') card.querySelector('[data-q=payee] .qpic').style.cssText = pic(picked('mnType')[0] || 'Other', 800, 300);
    var sh = $('mcSheet'); if (sh) sh.scrollTop = Math.max(0, card.offsetTop - 70);
  }
  function summary() {
    var rows = [['where', [v('mnCity'), v('mnCountry')].filter(String).join(', ')], ['type', picked('mnType').map(L).join('')], ['what', v('mnWhat') + (voice ? (v('mnWhat') ? ' \u00B7 ' : '') + '\uD83C\uDFA4 ' + L('Voice message added') : '')], ['amount', v('mnAmt') ? v('mnCur') + ' ' + v('mnAmt') : ''], ['due', v('mnDue')], ['payee', v('mnPayee')], ['me', [v('mnName'), v('mnEmail'), v('mnPhone')].filter(String).join(' \u00B7 ')]];
    var ask = { where: 'Where do you live?', type: 'What do you need help with?', what: 'What exactly is needed?', amount: 'How much money is needed?', due: 'When must it be paid?', payee: 'Who must be paid?', me: 'Who are you?' };
    $('mnSum').innerHTML = mode === 'easy' ? rows.filter(function (r) { return STEPS.indexOf(r[0]) >= 0; }).map(function (r) { return '<button type="button" class="sum" data-s="' + r[0] + '"><small>' + esc(L(ask[r[0]])) + '</small><span>' + (esc(r[1]) || '\u2014') + '</span><i>' + esc(L('change')) + '</i></button>'; }).join('') : '';
  }
  function nextStep(skip) {
    var name = STEPS[step], m = '';
    if (!skip) {
      if (name === 'type' && !picked('mnType').length) m = 'Please choose one.';
      if (name === 'what' && !v('mnWhat') && !voice) m = 'Please tell us what is needed.';
      if (name === 'me' && !v('mnName')) m = 'Please add your name.';
      else if (name === 'me' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('mnEmail'))) m = 'Please add your email. Your status updates are sent there.';
    }
    if (m) { $('mnStepMsg').textContent = L(m); return; }
    if (step < STEPS.length - 1) { step++; showStep(); }
  }
  function setMode(m) {
    if (touched) draftSave(); var s = 0; try { if (localStorage.getItem('ccNeedMode') === m) s = Number(localStorage.getItem('ccNeedStep')) || 0; localStorage.setItem('ccNeedMode', m); } catch (e) {}
    useMode(m);
    step = draftAll().need ? Math.min(s, STEPS.length - 1) : 0; paint();
  }
  /* ---------- voice message (1 minute, goes to the team; kept on this phone with the answers until sent) ---------- */
  var recNow = null;
  function voiceKeep() { try { if (voice) localStorage.setItem('ccNeedVoice', JSON.stringify({ at: Date.now(), v: voice })); else localStorage.removeItem('ccNeedVoice'); } catch (e) {} }
  try { var vk = JSON.parse(localStorage.getItem('ccNeedVoice') || 'null'); if (vk && Date.now() - vk.at < DDAYS * 864e5) voice = vk.v; else voiceKeep(); } catch (e) {}
  function voiceShow(msg) {
    var b = $('mnVoice'); if (!b) return;
    b.innerHTML = (msg ? '<p>' + esc(L(msg)) + '</p>' : '') + (voice ? '<audio controls src="' + voice + '"></audio><button type="button" class="lnk" id="mnVoiceDel">' + esc(L('Delete recording')) + '</button>' : '');
    if ($('mnVoiceDel')) $('mnVoiceDel').addEventListener('click', function () { voice = ''; voiceKeep(); voiceShow(''); });
    if ($('mnRec')) $('mnRec').classList.toggle('rec', !!recNow);
    if ($('mnRec')) $('mnRec').textContent = recNow ? '\u23F9 ' + L('Stop recording') : '\uD83C\uDFA4 ' + L('Record my voice');
  }
  function voiceSet(blob) {
    if (blob.size > 2200000) return voiceShow('That recording is too long. Please keep it under 1 minute.');
    var rd = new FileReader(); rd.onload = function () { voice = String(rd.result).replace(/^data:([^;,]+)[^,]*,/, 'data:$1;base64,'); voiceKeep(); voiceShow('Recording saved. Listen to it here.'); }; rd.readAsDataURL(blob);
  }
  function voiceFallback() { var f = $('mnVoiceFile'); if (f) f.hidden = false; voiceShow('The microphone did not open here. Choose a voice recording from your phone, or write.'); }
  function voiceTap() {
    if (recNow) { try { recNow.stop(); } catch (e) {} return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) return voiceFallback();
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (st) {
      var parts = [], r; try { r = new MediaRecorder(st, { audioBitsPerSecond: 32000 }); } catch (e) { r = new MediaRecorder(st); }
      recNow = r; r.ondataavailable = function (e) { if (e.data && e.data.size) parts.push(e.data); };
      var t = setTimeout(function () { if (recNow === r) r.stop(); }, 60000);
      r.onstop = function () { clearTimeout(t); recNow = null; st.getTracks().forEach(function (x) { x.stop(); }); if (parts.length) voiceSet(new Blob(parts, { type: r.mimeType || 'audio/webm' })); else voiceShow(''); };
      r.start(); voiceShow('Recording. Speak now, up to 1 minute.');
    }).catch(voiceFallback);
  }
  /* ---------- read the question out loud, only when this phone has a voice for the language ---------- */
  function hearSetup() {
    if (!window.speechSynthesis) return;
    var want = (SPEAK[lang] || (lang === 'en' ? 'en-US' : '')).slice(0, 2), vo = want && speechSynthesis.getVoices().filter(function (x) { return x.lang.slice(0, 2).toLowerCase() === want; })[0]; if (!vo) return;
    Array.prototype.forEach.call(document.querySelectorAll('#mnCard .hear'), function (b) {
      b.hidden = false; b.onclick = function () { var s = b.closest('.q'), t = [s.querySelector('.ask').firstChild.textContent].concat(Array.prototype.map.call(s.querySelectorAll('.askhelp,label:not(.fullonly):not(.agree)'), function (x) { return x.textContent; })).join('. '), sp = new SpeechSynthesisUtterance(t); sp.voice = vo; sp.lang = vo.lang; sp.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(sp); };
    });
  }
  function howLang() { return /^(sw|fr|es)$/.test(lang) ? lang : 'en'; }
  function billPic() { /* show the bill photo they picked, so they can see it is the right one */
    var f = ($('mnProof').files || [])[0], up = $('mnUp'), pv = up.querySelector('.pv');
    up.classList.toggle('has', !!f); $('mnUpDel').hidden = !f; pv.style.backgroundImage = '';
    up.querySelector('b').textContent = '\uD83D\uDCF7 ' + L(f ? 'Change photo' : 'Add a photo of the bill');
    if (f) { var rd = new FileReader(); rd.onload = function () { pv.style.backgroundImage = 'url("' + rd.result + '")'; }; rd.readAsDataURL(f); }
  }
  function wireNeed(body) {
    $('mnProof').addEventListener('change', billPic); $('mnUpDel').addEventListener('click', function () { $('mnProof').value = ''; billPic(); });
    $('mnGo').addEventListener('click', sendNeed); mine();
    $('mnLang').addEventListener('change', function () {
      var l = this.value, m = $('mnLangMsg'); m.textContent = '\u2026'; if (touched) draftSave();
      setLang(l, function (ok) { if (ok) { labels(); paint(); } else { m.textContent = 'This language is not ready right now. Please try again or choose another.'; $('mnLang').value = lang; } });
    });
    Array.prototype.forEach.call(body.querySelectorAll('.way[data-w]'), function (b) { b.addEventListener('click', function () { var w = b.getAttribute('data-w'); if (w === 'help') { $('mnAskHelp').hidden = !$('mnAskHelp').hidden; return; } setMode(w); }); });
    $('mnMode').addEventListener('click', function () { setMode(mode === 'easy' && !talk ? 'full' : 'easy'); });
    $('mnWays').addEventListener('click', function () { if (touched) draftSave(); useMode(''); paint(); $('mcSheet').scrollTop = 0; });
    $('mnType').addEventListener('click', function (e) { if (talk && STEPS[step] === 'type' && e.target.closest('button') && picked('mnType').length) setTimeout(function () { if (STEPS[step] === 'type') nextStep(false); }, 350); });
    if ($('mnHow')) fetch('../assets/video/connector-how-' + howLang() + '.mp4', { method: 'HEAD' }).then(function (r) { if (r.ok && $('mnHow')) $('mnHow').hidden = false; }).catch(function () {}); /* only when the video can play */
    if ($('mnHow')) $('mnHow').addEventListener('click', function () { var b = $('mnHowBox'); b.hidden = !b.hidden; b.innerHTML = b.hidden ? '' : '<video controls autoplay playsinline preload="metadata" poster="../assets/video/connector-how-' + howLang() + '.jpg" src="../assets/video/connector-how-' + howLang() + '.mp4"></video>'; });
    $('mnNext').addEventListener('click', function () { nextStep(false); }); $('mnSkip').addEventListener('click', function () { nextStep(true); });
    $('mnBack').addEventListener('click', function () { if (step) { step--; showStep(); } });
    $('mnSum').addEventListener('click', function (e) { var b = e.target.closest('.sum'); if (b) goStep(b.getAttribute('data-s')); });
    $('mnCountry').addEventListener('change', function () { var c = curOf(this.value); if (c && !v('mnCur')) { $('mnCur').value = c; } });
    $('mnRec').addEventListener('click', voiceTap); $('mnVoiceFile').addEventListener('change', function () { if (this.files[0]) voiceSet(this.files[0]); }); voiceShow('');
    hearSetup(); if (mode === 'easy') showStep();
  }
  function labels() { /* tabs and Back in the chosen language */
    var t = { need: 'I have a need', help: 'I want to help', board: 'Needs board' };
    Array.prototype.forEach.call(document.querySelectorAll('#mcSheet .tabs button'), function (b) { b.textContent = L(t[b.getAttribute('data-t')]); });
    if ($('mcClose')) $('mcClose').textContent = '\u2039 ' + L('Back');
  }
  var WICON = { 'Pray': '\uD83D\uDE4F', 'Give money': '\uD83D\uDC9B', 'Job leads / work': '\uD83D\uDCBC', 'Skills / services': '\uD83D\uDEE0\uFE0F', 'Connections / referrals': '\uD83D\uDD17', 'Visit or call': '\uD83D\uDCDE' };
  function helpForm() {
    return '<div data-illo="1" class="card"><h3>I want to help</h3>' +
      '<div class="hint">Thank you for being a destiny helper. The team matches verified needs with people who can help, and pays providers directly when possible, so your gift goes where it is meant to go.</div>' +
      '<div class="hint" style="margin-top:8px"><b>You do not need to join or sign in.</b> Your answers stay on this phone while you type, so you can leave and come back.</div>' +
      contactFields('mh') +
      '<label>How can you help? (pick all that fit)</label>' + chips('mhWays', WAYS, true, WICON) +
      '<label>Which kinds of need? (optional)</label>' + chips('mhTypes', TYPES, true) +
      '<label for="mhSkills">Skills, job leads or connections you can share</label><textarea id="mhSkills"></textarea>' +
      '<label for="mhNotes">Anything else?</label><textarea id="mhNotes"></textarea>' +
      '<button type="button" class="go" id="mhGo">Send my offer to the team</button><div class="out" id="mhOut" role="status"></div></div>';
  }
  function boardView() {
    return '<div data-illo="1" class="card"><h3>Needs board</h3><div class="hint">What God is doing through this community. Each person has a random screen name. Real names and stories are never shown.</div>' +
      '<div id="mcBoard" class="hint" style="margin-top:10px">Loading\u2026</div></div>' +
      '<div data-illo="1" class="card"><h3>How it works</h3><ul class="how">' +
      '<li><b>Measured need.</b> "Distribution was made unto every man according as he had need" (Acts 4:35). We ask for the exact amount and the bill.</li>' +
      '<li><b>Checked first.</b> Before anyone receives help, the team checks their identity, their location and the bill. The money goes to the provider when possible, or we ask for the receipt.</li>' +
      '<li><b>Appointed people.</b> Like the seven "of honest report" in Acts 6:3, a small team reviews each need.</li>' +
      '<li><b>Family, church and local help first.</b> 1 Timothy 5:4, 8. We help people find programs where they live.</li>' +
      '<li><b>Work is part of the plan.</b> 2 Thessalonians 3:10. We share job leads and skills.</li>' +
      '<li><b>Honest records.</b> "Providing for honest things, not only in the sight of the Lord, but also in the sight of men" (2 Corinthians 8:21). Every gift and payment is written down.</li>' +
      '<li><b>God is the source.</b> "My help cometh from the Lord" (Psalm 121:2).</li></ul></div>';
  }
  function paintBoard() {
    var box = $('mcBoard'); if (!box) return;
    if (!board || !board.success) { box.textContent = board ? 'The board will fill in as needs are placed and met. Check back soon.' : 'Loading\u2026'; return; }
    var rows = TYPES.map(function (t) { var b = board.byType[t] || { placed: 0, met: 0 }; return b.placed ? '<div class="kind" style="' + pic(t, 400, 240) + '"><b>' + esc(t) + '</b><span>' + b.placed + ' placed \u00B7 ' + b.met + ' met</span></div>' : ''; }).join('');
    box.innerHTML = '<div class="stats"><div><b>' + board.placed + '</b><span>Placed</span></div><div><b>' + board.inProgress + '</b><span>In progress</span></div><div><b>' + board.met + '</b><span>Met</span></div></div>' +
      (rows ? '<div class="kinds">' + rows + '</div>' : '<div>No needs placed yet. Be the first to declare a need or offer to help.</div>') + linesHtml();
    Array.prototype.forEach.call(box.querySelectorAll('.ican'), function (b) { b.addEventListener('click', function () { var x = board.lines[Number(b.getAttribute('data-i'))]; if (x) offer(x); }); });
    if ($('mcCur')) $('mcCur').addEventListener('change', function () { try { localStorage.setItem('ccMyCur', this.value); } catch (e) {} paintBoard(); paintTicker(); });
  }
  /* ---------- both currencies (v3): the need in its own currency and in the money of the person looking ---------- */
  var CURS = ['USD', 'KES', 'NGN', 'GHS', 'UGX', 'TZS', 'ZAR', 'RWF', 'ETB', 'XAF', 'XOF', 'CDF', 'ZMW', 'EUR', 'GBP', 'CAD', 'AUD', 'JMD', 'HTG', 'MXN', 'BRL', 'INR', 'PHP', 'CNY'], rates = null;
  var REG = { US: 'USD', KE: 'KES', NG: 'NGN', GH: 'GHS', UG: 'UGX', TZ: 'TZS', ZA: 'ZAR', RW: 'RWF', ET: 'ETB', CM: 'XAF', SN: 'XOF', CI: 'XOF', CD: 'CDF', ZM: 'ZMW', GB: 'GBP', CA: 'CAD', AU: 'AUD', JM: 'JMD', HT: 'HTG', MX: 'MXN', BR: 'BRL', IN: 'INR', PH: 'PHP', FR: 'EUR', DE: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', BE: 'EUR', IE: 'EUR' };
  function code(c) { c = String(c || '').toUpperCase().replace(/[^A-Z$\u20AC\u00A3\u20A6]/g, ''); return { '$': 'USD', 'US$': 'USD', 'US': 'USD', 'DOLLARS': 'USD', 'DOLLAR': 'USD', 'KSH': 'KES', 'KSHS': 'KES', 'SHILLINGS': 'KES', 'NAIRA': 'NGN', '\u20A6': 'NGN', '\u20AC': 'EUR', '\u00A3': 'GBP', 'CEDIS': 'GHS' }[c] || c; }
  function myCur() { try { var s = localStorage.getItem('ccMyCur'); if (s) return s; } catch (e) {} return REG[((navigator.language || '').split('-').pop() || '').toUpperCase()] || 'USD'; }
  function money(n, c) { return c + ' ' + Number(n).toLocaleString('en-US', { maximumFractionDigits: n < 100 ? 2 : 0 }); }
  function other(x) { /* the same amount in the viewer's currency, or '' if it can't be worked out */
    var a = code(x.cur), b = myCur(); if (!x.amount || !rates || a === b || !rates[a] || !rates[b]) return '';
    return 'about ' + money(x.amount / rates[a] * rates[b], b);
  }
  function loadRates() {
    if (rates) return;
    try { var k = JSON.parse(localStorage.getItem('ccRates') || 'null'); if (k && Date.now() - k.at < 432e5) { rates = k.r; return; } } catch (e) {}
    fetch('https://open.er-api.com/v6/latest/USD').then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.rates) return; rates = j.rates; try { localStorage.setItem('ccRates', JSON.stringify({ at: Date.now(), r: rates })); } catch (e) {}
      paintBoard(); paintTicker();
    }).catch(function () {});
  }
  function who(x) { return !x.age ? '' : /s$/.test(x.age) ? 'in their ' + x.age : /^\d/.test(x.age) ? 'age ' + x.age : x.age; }
  function offer(x) { /* from a need on the board to the help form, with the type and screen name filled in */
    tab = 'help'; paint();
    Array.prototype.forEach.call(document.querySelectorAll('#mhTypes button'), function (b) { if (b.getAttribute('data-v') === x.type) b.classList.add('on'); });
    var n = $('mhNotes'), line = 'I can help ' + x.name + ' (' + x.type + ').'; if (n.value.indexOf(x.name) < 0) n.value = (n.value ? n.value + '\n' : '') + line;
    touched = true; draftSave(); $('mcSheet').scrollTop = 0;
  }
  function linesHtml() {
    var L = (board && board.lines) || []; if (!L.length) return '';
    return '<label for="mcCur">Show amounts in my currency too</label><select id="mcCur">' + CURS.concat(CURS.indexOf(myCur()) < 0 ? [myCur()] : []).map(function (c) { return '<option' + (c === myCur() ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
      L.map(function (x, i) {
        var o = other(x), pc = x.amount && x.got ? Math.min(100, Math.round(x.got / x.amount * 100)) : 0;
        return '<div class="need"><div class="npic" style="' + pic(x.type, 800, 300) + '"><span class="st s' + (x.status === 'Met' ? 3 : x.status === 'Placed' ? 1 : 2) + '">' + esc(x.status) + '</span><b>' + esc(x.type) + '</b></div><div class="nin">' +
          (x.amount ? '<div class="amt">' + esc(money(x.amount, code(x.cur) || 'USD')) + '</div>' + (o ? '<div class="hint">' + esc(o) + '</div>' : '') : '') +
          '<div class="who"><b>' + esc(x.name) + '</b>' + [who(x), x.place].filter(String).map(function (t) { return ' \u00B7 ' + esc(t); }).join('') + '</div>' +
          (x.got ? '<div class="bar"><i style="width:' + pc + '%"></i></div><div class="hint">' + esc(money(x.got, code(x.cur) || 'USD')) + ' met so far</div>' : '') +
          '<div class="chk' + (x.checked ? ' ok' : '') + '">' + (x.checked ? '\u2713 Identity, location and need checked' : 'Not checked yet') + '</div>' +
          (x.status === 'Met' ? '' : '<button type="button" class="ican" data-i="' + i + '">I can help with this</button>') + '</div></div>';
      }).join('') + '<div class="hint" style="margin-top:8px">Converted amounts are estimates. <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Rates By Exchange Rate API</a></div>';
  }
  function loadBoard(cb) {
    run('needsBoard', [], function (r) { board = r; if (r && r.lines && r.lines.length) loadRates(); paintBoard(); paintTicker(); if (cb) cb(); });
  }
  function shrink(file, cb) {
    if (!file) return cb('');
    var rd = new FileReader();
    rd.onload = function () {
      var img = new Image();
      img.onload = function () {
        var s = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        try { cb(c.toDataURL('image/jpeg', 0.8)); } catch (e) { cb(''); }
      };
      img.onerror = function () { cb(''); };
      img.src = rd.result;
    };
    rd.onerror = function () { cb(''); };
    rd.readAsDataURL(file);
  }
  function v(id) { var e = $(id); return e ? String(e.value || '').trim() : ''; }
  function sendNeed() {
    var out = $('mnOut'), f = {
      name: v('mnName'), email: v('mnEmail'), phone: v('mnPhone'), country: v('mnCountry'), city: v('mnCity'),
      type: picked('mnType')[0] || 'Other', what: v('mnWhat'), currency: v('mnCur'), amount: v('mnAmt'), usd: v('mnUsd'), due: v('mnDue'),
      grows: picked('mnGrows')[0] || '', growsHow: v('mnGrowsHow'), household: v('mnHouse'), income: v('mnIncome'), job: v('mnJob'),
      asked: v('mnAsked'), skills: v('mnSkills'), payee: v('mnPayee'), prayer: v('mnPrayer'), agree: !!($('mnAgree') && $('mnAgree').checked), showBoard: !!($('mnBoard') && $('mnBoard').checked), lang: lang
    };
    if (!f.name) { out.textContent = L('Please add your name.'); return; }
    if (user() && user().email) f.email = user().email;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) { out.textContent = L('Please add your email. Your status updates are sent there.'); return; }
    if (!f.what && !voice) { out.textContent = L('Please tell us what is needed.'); return; }
    if (!f.agree) { out.textContent = L('Please check the box to agree to how the Member Connector works.'); return; }
    var btn = $('mnGo'); btn.disabled = true; out.textContent = L('Sending\u2026');
    shrink(($('mnProof').files || [])[0], function (proof) { post(f, proof); });
  }
  /* ---------- send; join or sign in at the end ---------- */
  function heldBox(ref, email) {
    return '<div class="join"><h4>' + esc(L('One last step: check your email')) + '</h4><p>' + esc(L('We saved your need. Your reference is')) + ' <b>' + esc(ref) + '</b>.</p><p>' + esc(L('We sent an email to')) + ' <b>' + esc(email) + '</b>.</p><p>' + esc(L('Open it and tap the button that says "Verify Email". Your need then goes to the team by itself. You do not have to fill this out again.')) + '</p><button type="button" class="lnk" id="mjResend">' + esc(L('No email? Check spam, or tap here to send it again.')) + '</button><div id="mjMsg" role="status"></div></div>';
  }
  function sentOk() { var c = $('mnCard'); if (c) c.classList.add('sentok'); var sh = $('mcSheet'); if (sh && c) sh.scrollTop = Math.max(0, c.offsetTop - 70); }
  function post(f, proof) {
    var out = $('mnOut'), btn = $('mnGo'), u = user(), args = [f, proof, voice]; if (!out) return;
    if (f.finish) { out.innerHTML = heldBox(f.finish, f.email); $('mjResend').addEventListener('click', function () { resend(f.email); }); sentOk(); return; } /* the team already filled this one out */
    if (u && u.token) args.push(u.token);
    out.textContent = L('Sending\u2026'); btn.disabled = true;
    run('needSubmit', args, function (r) {
      btn.disabled = false; btn.style.display = '';
      if (r && r.success) {
        draftClear('need'); sent.need = true; voice = ''; voiceKeep(); btn.style.display = 'none'; try { localStorage.removeItem('ccNeedStep'); } catch (e) {}
        if (r.held) out.innerHTML = heldBox(r.ref, f.email);
        else out.innerHTML = esc(L('Received. Your reference is')) + ' <b>' + esc(r.ref) + '</b>. ' + esc(L('The team will review it and pray.')) + ' ' + (r.crisis ? '' : esc(L('We will email you every day with the status until it is met.')) + ' ') +
          (lang === 'en' ? 'For prayer with the whole community right away, post a prayer request in <a href="' + GROUP_URL + '" target="_blank" rel="noopener">Faith and Findings Forum</a> (leave out private details).' : '') +
          (r.crisis ? '<div class="warn">' + esc(L('You are not alone. If you are thinking about ending your life or are in danger, call or text 988 (US) or your local emergency number right now. A person from our team is being told.')) + '</div>' : '');
        if ($('mjResend')) $('mjResend').addEventListener('click', function () { resend(f.email); });
        sentOk(); loadBoard(); mine(); return;
      }
      if (r && (r.need === 'join' || r.need === 'login')) return gate(r.need, f, proof, r.message);
      out.textContent = L((r && r.message) || 'Could not send. Your answers are saved on this phone. Please try again.');
    }, function (e) {
      btn.disabled = false; var m = String((e && e.message) || e);
      if (/sign in again/i.test(m)) return gate('login', f, proof, 'Please sign in again to send your need.');
      out.textContent = L('Could not send. Your answers are saved on this phone. Please try again.') + (lang === 'en' ? ' (' + m + ')' : '');
    });
  }
  /* link from a team-entered request: #connector-finish=REF.CODE */
  function finish(ref, sig) {
    useMode('easy'); step = STEPS.length - 1; tab = 'need'; open('need'); $('mnCard').classList.add('sentok'); $('mnGo').style.display = 'none';
    var out = $('mnOut'); out.textContent = '\u2026';
    run('needInvite', [ref, sig], function (r) {
      if (!r || !r.success) { out.textContent = L('This link is not valid anymore.'); return; }
      var f = { finish: ref, name: r.name, email: r.email }, go = function () { $('mnCard').classList.add('sentok'); gate('join', f, '', 'Someone on our team filled out your request for you. Join (free) to send it.'); $('mjEdit').hidden = true; };
      if (r.lang && r.lang !== lang) setLang(r.lang, function () { labels(); paint(); go(); }); else go();
    }, function () { out.textContent = L('Could not send. Your answers are saved on this phone. Please try again.'); });
  }
  function say(t) { var m = $('mjMsg'); if (m) m.textContent = t; }
  function resend(email) { say(L('Sending\u2026')); run('resendVerification', [email], function (r) { say((r && r.message) || 'Please try again.'); }); }
  function ageGroup(d) {
    var b = new Date(d + 'T12:00:00'), t = new Date(); if (isNaN(b) || b > t) return null;
    var a = t.getFullYear() - b.getFullYear(); if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) a--;
    return a < 12 ? 'Under 12' : a < 18 ? 'Teen (13-17)' : a < 28 ? 'Young Adult (18-27)' : a < 61 ? 'Adult (28-60)' : 'Senior (60+)'; /* same groups as the main sign-up page */
  }
  function gate(kind, f, proof, msg) {
    var out = $('mnOut'), join = kind === 'join', full = $('fullDisclosures'); $('mnGo').style.display = 'none';
    out.innerHTML = '<div class="join"><h4>' + esc(L(join ? 'Join to send your need' : 'Sign in to send your need')) + '</h4><p>' + esc(L(msg || '')) + '</p>' +
      '<p class="hint">' + esc(L('Email')) + ': <b>' + esc(f.email) + '</b> <button type="button" class="lnk" id="mjEdit">' + esc(L('change')) + '</button></p>' +
      (join ? '<label for="mjDob">' + esc(L('Date of birth')) + '</label><input type="date" id="mjDob">' : '') +
      '<label for="mjPw">' + esc(L(join ? 'Make a password (8 or more characters)' : 'Password')) + '</label><input type="password" id="mjPw" autocomplete="' + (join ? 'new' : 'current') + '-password">' +
      '<button type="button" class="lnk" id="mjShow">' + esc(L('Show password')) + '</button>' +
      (join ? '<label class="agree"><input type="checkbox" id="mjAgree"><span>' + esc(L('I have read and agree to the Privacy Notice and Terms of Service. I will get an email about my request each day while it is open, and I can stop the daily ones any time.')) + '</span></label>' +
        '<details class="hint"><summary>' + esc(L('Read the Privacy Notice & Terms')) + '</summary>' + (full ? full.innerHTML : '') + '</details>' : '') +
      '<button type="button" class="go" id="mjGo">' + esc(L(join ? 'Join and send my need' : 'Sign in and send my need')) + '</button><div id="mjMsg" role="status"></div>' +
      '<p class="hint">' + (join ? esc(L('Already a member?')) + ' <button type="button" class="lnk" id="mjSwap">' + esc(L('Sign in')) + '</button>' : '<button type="button" class="lnk" id="mjForgot">' + esc(L('Forgot password?')) + '</button>') + '</p></div>';
    $('mjEdit').addEventListener('click', function () { out.innerHTML = ''; $('mnGo').style.display = ''; goStep('me'); var e = $('mnEmail'); e.focus(); e.scrollIntoView({ block: 'center' }); });
    $('mjShow').addEventListener('click', function () { var p = $('mjPw'), h = p.type === 'password'; p.type = h ? 'text' : 'password'; this.textContent = L(h ? 'Hide password' : 'Show password'); });
    if ($('mjSwap')) $('mjSwap').addEventListener('click', function () { gate('login', f, proof, 'Sign in with the email you joined with.'); });
    if ($('mjForgot')) $('mjForgot').addEventListener('click', function () { say(L('Sending\u2026')); run('requestPasswordReset', [f.email], function (r) { say((r && r.message) || 'Please try again.'); }); });
    $('mjGo').addEventListener('click', function () {
      var b = this, pw = $('mjPw').value, fail = function (m) { b.disabled = false; say(L(m)); };
      if (join) {
        var dob = $('mjDob').value, g = dob && ageGroup(dob);
        if (!g) return say(L('Please add your date of birth.'));
        if (pw.length < 8) return say(L('Your password needs 8 or more characters.'));
        if (!$('mjAgree').checked) return say(L('Please check the box to agree.'));
        b.disabled = true; say(L('Creating your account. Please stay on this page\u2026'));
        run('registerUser', [f.email, pw, f.name, dob, g, 'No', '', '', '', { browser: navigator.userAgent, timestamp: new Date().toISOString() }], function (r) {
          if (r && r.success) return post(f, proof);
          if (r && r.isDuplicate) return gate('login', f, proof, 'You already have an account with this email. Sign in to send your need.');
          fail((r && r.message) || 'Could not create your account. Please try again.');
        }, function (e) { fail(String((e && e.message) || e)); });
      } else {
        if (!pw) return say(L('Please type your password.'));
        b.disabled = true; say(L('Signing you in\u2026'));
        run('loginUser', [f.email, pw], function (r) {
          if (r && r.success) { signedIn(r); f.email = r.email || f.email; return post(f, proof); }
          if (r && r.unverified) return post(f, proof); /* joined but not confirmed yet: hold the need for them */
          fail((r && r.message) || 'Could not sign you in. Please try again.');
        }, function (e) { fail(String((e && e.message) || e)); });
      }
    });
    out.scrollIntoView({ block: 'start' });
  }
  function signedIn(res) { /* same steps as the main log in, behind this sheet */
    currentUser = res;
    [function () { switchPage('appPage'); }, function () { $('entryDate').valueAsDate = new Date(); }, function () { loadProfile(); }, function () { renderDay(); }, function () { renderCorner(); }, function () { renderWorkoutOfDay(); }, function () { loadMusic(); }]
      .forEach(function (fn) { try { fn(); } catch (e) {} });
  }
  function mine() { /* a member's own requests and where each one stands */
    var u = user(), box = $('mnMine'); if (!box || !u || !u.token) return;
    run('myNeeds', [u.token], function (r) {
      var n = (r && r.needs) || [], b = $('mnMine'); if (!b || !n.length) return;
      b.innerHTML = '<div data-illo="1" class="card"><h3>' + esc(L('My requests')) + '</h3>' + n.map(function (x) { return '<div class="mreq"><span class="mp" style="' + pic(x.type, 160, 160) + '"></span><span><b>' + esc(L(x.type)) + '</b> <span class="st s' + (x.status === 'Met' ? 3 : /New|Awaiting/i.test(x.status) ? 1 : 2) + '">' + esc(L(x.status)) + '</span><br><span class="hint">' + esc(x.ref) + '</span>' + (x.shown && x.screen ? '<br><span class="hint">On the board as ' + esc(x.screen) + '</span>' : '') + (x.missing && x.missing.length && !/^(Met|Closed)$/.test(x.status) ? '<br><span class="hint">' + esc(L('Still to check')) + ': ' + esc(x.missing.map(L).join(', ')) + '</span>' : '') + '</span></div>'; }).join('') + '</div>';
    }, function () {});
  }
  function sendHelp() {
    var out = $('mhOut'), f = { name: v('mhName'), email: v('mhEmail'), phone: v('mhPhone'), country: v('mhCountry'), city: v('mhCity'), ways: picked('mhWays'), types: picked('mhTypes'), skills: v('mhSkills'), notes: v('mhNotes') };
    if (!f.name) { out.textContent = 'Please add your name.'; return; }
    if (!f.email && !f.phone) { out.textContent = 'Please add an email or a phone / WhatsApp number.'; return; }
    if (!f.ways.length) { out.textContent = 'Pick at least one way you can help.'; return; }
    var btn = $('mhGo'); btn.disabled = true; out.textContent = 'Sending\u2026';
    run('helperSubmit', [f], function (r) {
      btn.disabled = false; if (r && r.success) { draftClear('help'); sent.help = true; }
      out.textContent = (r && r.success) ? 'Thank you. The team will reach out when there is a verified need you can help with. "Bear ye one another\u2019s burdens" (Galatians 6:2).' : ((r && r.message) || 'Could not send. Please try again.');
    });
  }
  function paint() {
    var body = $('mcBody'); if (!body) return;
    Array.prototype.forEach.call(document.querySelectorAll('#mcSheet .tabs button'), function (b) { b.classList.toggle('on', b.getAttribute('data-t') === tab); });
    $('mcHero').style.backgroundImage = 'linear-gradient(180deg,rgba(43,28,66,.25),rgba(43,28,66,.88)),' + pic(tab, 1000, 520).replace('background-image:', '');
    $('mcSheet').classList.toggle('steps', tab === 'need' && mode === 'easy');
    body.innerHTML = tab === 'need' ? needForm() : tab === 'help' ? helpForm() : boardView();
    wireChips(body); sent[tab] = false; touched = false; draftRestore();
    body.dir = tab === 'need' && /^(ar|ur)$/.test(lang) ? 'rtl' : 'ltr';
    if (tab === 'need') wireNeed(body);
    if (tab === 'help') $('mhGo').addEventListener('click', sendHelp);
    if (tab === 'board') { paintBoard(); loadBoard(); }
  }
  function open(t) {
    var sh = $('mcSheet');
    if (!sh) {
      sh = document.createElement('div'); sh.id = 'mcSheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', 'Member Connector');
      sh.innerHTML = '<div class="top"><button type="button" id="mcClose">\u2039 Back</button><b>Member Connector</b></div><div class="wrap">' +
        '<div class="verse" id="mcHero">\u201CI will lift up mine eyes unto the hills, from whence cometh my help. My help cometh from the Lord.\u201D<b>Psalm 121:1\u20132</b></div>' +
        '<div class="tabs"><button type="button" data-t="need">I have a need</button><button type="button" data-t="help">I want to help</button><button type="button" data-t="board">Needs board</button></div>' +
        '<div id="mcBody"></div><p class="credit">Photos: Unsplash</p></div>';
      document.body.appendChild(sh);
      $('mcClose').addEventListener('click', close);
      var keep = function () { if (touched && !sent[tab]) draftSave(); };
      sh.addEventListener('input', function () { touched = true; sent[tab] = false; keep(); });
      sh.addEventListener('change', keep);
      sh.addEventListener('click', function (e) { if (e.target.closest('.chips button')) { touched = true; sent[tab] = false; setTimeout(keep, 0); } });
      window.addEventListener('pagehide', function () { if (sh.classList.contains('on')) keep(); });
      window.addEventListener('popstate', function () { if (sh.classList.contains('on')) hide(); });
      sh.querySelector('.tabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { if (touched) keep(); tab = b.getAttribute('data-t'); paint(); sh.scrollTop = 0; } });
    }
    if (t) tab = t; labels(); micLang();
    if (!mode && !fresh && draftAll().need) { try { useMode(localStorage.getItem('ccNeedMode') || 'full'); step = Math.min(Number(localStorage.getItem('ccNeedStep')) || 0, STEPS.length - 1); } catch (e) {} }
    var was = sh.classList.contains('on');
    sh.classList.add('on'); sh.scrollTop = 0; paint();
    /* phone Back closes this sheet instead of leaving the app */
    if (!was) try { history.pushState({ mcSheet: 1 }, '', location.href); } catch (e) {}
  }
  function hide() { var sh = $('mcSheet'); if (sh) sh.classList.remove('on'); window.ccMicLang = ''; if (recNow) try { recNow.stop(); } catch (e) {} }
  function close() { hide(); try { if (history.state && history.state.mcSheet) history.back(); } catch (e) {} }

  /* ---------- home screen: button + ticker ---------- */
  function tickerText() {
    if (!board || !board.success) return 'Have a need, or want to help? Tap here. Real names are never shown.';
    var parts = ['Needs placed: ' + board.placed, 'In progress: ' + board.inProgress, 'Needs met: ' + board.met];
    TYPES.forEach(function (t) { var b = board.byType[t]; if (b && b.placed) parts.push(t + ': ' + b.placed + ' placed, ' + b.met + ' met'); });
    ((board.lines) || []).filter(function (x) { return x.status !== 'Met'; }).slice(0, 5).forEach(function (x) { var o = other(x); parts.push([x.name, who(x), x.place, x.type, x.amount ? money(x.amount, code(x.cur) || 'USD') + (o ? ' (' + o + ')' : '') : ''].filter(String).join(', ')); });
    parts.push('Tap to declare a need or offer help');
    return parts.join('   \u2022   ');
  }
  function paintTicker() { var s = document.querySelector('#mcTicker .run span'); if (s) s.textContent = tickerText(); }
  function addHome() {
    var acts = document.querySelector('#ccWelcome .acts'); if (!acts) return false;
    if (!$('mcHomeBtn')) {
      var b = document.createElement('button'); b.type = 'button'; b.id = 'mcHomeBtn'; b.className = 'ccw-btn glass';
      b.textContent = '\uD83E\uDD1D Need help? Want to help?';
      b.addEventListener('click', function () { open('need'); });
      var after = document.querySelector('#ccWelcome .acts button[onclick="ccStudyOpen()"]');
      acts.insertBefore(b, after ? after.nextSibling : acts.firstChild ? acts.firstChild.nextSibling : null);
    }
    if (!$('mcTicker')) {
      var t = document.createElement('div'); t.id = 'mcTicker'; t.setAttribute('role', 'button'); t.setAttribute('aria-label', 'Needs board: needs placed and needs met. Tap to open.');
      t.innerHTML = '<div class="lab">Needs board \u00B7 Member Connector</div><div class="run"><span></span></div>';
      t.addEventListener('click', function () { open('board'); });
      acts.parentNode.insertBefore(t, acts.nextSibling);
      paintTicker();
    }
    return true;
  }
  window.ccConnector = { open: open, close: close, refresh: loadBoard };
  var fresh = false; /* a language link (#connector-sw) always starts at the choices, in that language; saved answers are kept */
  function fromLink() {
    var ln = /^#connector-(zh-CN|[a-z]{2})$/i.exec(location.hash || ''), want = ln && LANGS.map(function (x) { return x[0]; }).filter(function (x) { return x.toLowerCase() === ln[1].toLowerCase(); })[0];
    if (want) { fresh = true; return setTimeout(function () { var go = function () { open('need'); fresh = false; }; if (want === lang) go(); else setLang(want, go); }, 700); }
    var fin = /^#connector-finish=([\w-]+)\.([\w-]+)$/.exec(location.hash || ''); if (fin) return setTimeout(function () { finish(fin[1], fin[2]); }, 700);
    if (/connector|need/i.test(location.hash || '')) setTimeout(function () { open(/help/i.test(location.hash) ? 'help' : /board/i.test(location.hash) ? 'board' : 'need'); }, 700); }
  function boot() {
    var n = 0, iv = setInterval(function () { if (addHome() || ++n > 60) clearInterval(iv); }, 800);
    fromLink();
    setTimeout(function () { if (navigator.onLine !== false) loadBoard(); }, 2500);
    setInterval(function () { if (document.visibilityState === 'visible' && navigator.onLine !== false) loadBoard(); }, 300000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
