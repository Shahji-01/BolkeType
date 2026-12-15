import type { MessageDraft } from '../../../packages/shared/contracts';

export type Intent =
  | { kind: 'installed'; name: string }
  | { kind: 'media'; action: 'toggle' | 'stop' | 'next' | 'previous' }
  | { kind: 'find' | 'rename' | 'move'; name: string; to: string }
  | { kind: 'screen' }
  | { kind: 'draft'; draft: MessageDraft; name: string; compose: boolean }
  | { kind: 'open'; app: 'google' | 'whatsapp' | 'notepad' | 'calculator' | 'code' | 'youtube' | 'gmail' }
  | { kind: 'file'; value: string; code: boolean }
  | { kind: 'search' | 'folder' | 'summary' | 'explain'; value: string }
  | { kind: 'volume'; direction: 'up' | 'down' | 'mute' }
  | { kind: 'remind'; time: number; value: string }
  | { kind: 'screenshot' | 'unknown' };

const digits = (s: string) => s.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 2406));
export function address(d: MessageDraft) {
  if (d.channel === 'email') {
    if (!/^[a-z0-9_+.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(d.to) || /[\r\n]/.test(d.subject))
      throw Error('Enter one email address and a single-line subject.');
    return d.to;
  }
  const phone = digits(d.to).replace(/[ ()-]/g, '');
  if (!/^\+?[1-9]\d{7,14}$/.test(phone)) throw Error('Enter a WhatsApp number with country code.');
  return phone.replace(/^\+/, '');
}

export function composeURL(d: MessageDraft) {
  if (!d.body.trim()) throw Error('Enter a message first.');
  const to = address(d),
    body = encodeURIComponent(d.body);
  const url =
    d.channel === 'whatsapp'
      ? 'https://wa.me/' + to + '?text=' + body
      : 'mailto:' + to + '?subject=' + encodeURIComponent(d.subject) + '&body=' + body;
  if (url.length > 2000)
    throw Error('This draft is too long for a compose link. Shorten it or copy it manually.');
  return url;
}
function message(q: string, contacts: string): Intent {
  const channel = /whats?app|व्हाट्स|वाट्स|वॉट्स/i.test(q)
    ? 'whatsapp'
    : /e-?mail|ईमेल|मेल/i.test(q)
      ? 'email'
      : 'whatsapp';
  const clean = q.replace(/^(?:whats?app|व्हाट्सऐप|व्हाट्सएप|वाट्सएप|वॉट्सऐप)\s+(?:pe|par|पर|पे)\s+/i, '');
  const hindi = clean.match(
    /^(.{1,55}?)\s+(?:ko|को)\s+(?:(?:whatsapp|व्हाट्सएप|मैसेज|संदेश|message|email|ईमेल|मेल)\s*)+(?:bhej(?:o|na)?|kar(?:o)?|भेजो?|करो?|लिखो|likho)?\s*(?:do|दो)?\s*(?:(?:ki|कि)\s+)?[:,]?\s*(.*)$/i,
  );
  const en = clean.match(
    /^(?:(?:send|write|draft|compose)\s+)?(?:an?\s+)?(?:whatsapp(?:\s+message)?|text|message|e-?mail|msg)\s+(?:to\s+)?([^\s,:]+)(?:\s*[:,]\s*|\s+(?:(?:saying|that|about|regarding|asking)\s+)?)?(.*)$/i,
  );
  const inverse = clean.match(
    /^send\s+(\S+)\s+(?:an?\s+)?(?:whatsapp\s+)?(?:message|email|text)\s*(?:saying\s+|that\s+)?(.*)$/i,
  );
  const match = hindi || inverse || en;
  const compose = channel === 'email' && /^(write|draft|compose)|लिखो|likho/i.test(q);
  let name = match?.[1] || '',
    body = match ? match[2] || '' : '';
  if (compose && !/\bto\s/i.test(q) && !hindi) {
    name = '';
    body = q.replace(/^(?:write|draft|compose)\s+(?:an?\s+)?e-?mail\s*(?:for|about|requesting)?\s*/i, '');
  }
  const matches = contacts
    .split(/\r?\n/)
    .map((l) => l.split('|').map((x) => x.trim()))
    .filter(([alias]) => name && alias.toLowerCase() === name.toLowerCase());
  const to =
    matches.length === 1 ? matches[0][channel === 'email' ? 2 : 1] || '' : /[@\d]/.test(name) ? name : '';
  return { kind: 'draft', name, compose, draft: { channel, to, subject: '', body } };
}
export function parseIntent(raw: string, contacts = '', now = new Date()): Intent {
  const request = raw
    .trim()
    .replace(/^(?:हे|है)\s+बाइट[,.! ]+/u, '')
    .replace(/^(?:ओपन|ओपेन)\s+/u, 'open ')
    .replace(/^(?:वीएस कोड|वी एस कोड|वीएसकोड|vs coat|vs chord)(?=\s+(?:open|kholo|खोल|ओपन))/i, 'VS Code')
    .replace(/\s+(?:खोल दो|खोल देना|khol dena|kholna|खोलना)([.!?।]*)$/i, ' kholo$1')
    .replace(
      /^(?:(?:hey\s+)?(?:byte|bite|बाइट)[, .!]+|(?:can|could|would) you\s+|please\s+|प्लीज\s+|कृपया\s+)+/i,
      '',
    )
    .replace(
      /^(?:open\s+)?whats?\s*app[ ,]+(?:and\s+)?(?:send\s+)?(?:a\s+)?(?:msg|message|text)\b/i,
      'WhatsApp message',
    )
    .replace(
      /^(?:open\s+)?(?:gmail|email)[ ,]+(?:and\s+)?(?:send|write|draft)\s+(?:an?\s+)?(?:e-?mail|mail)\b/i,
      'write email',
    )
    .replace(/^send\s+(?:a\s+)?whats?\s*app\s+msg\b/i, 'WhatsApp message');
  const q = digits(request)
    .replace(/[.?!।]+$/u, '')
    .replace(/\s+(?:please|for me)$/i, '')
    .replace(/^(?:open|launch)\s+(?:the\s+)?(?:google(?:\.com)?|गूगल)[, ]+(?:and\s+)?(?=search|सर्च)/i, '')
    .replace(/^(?:google|गूगल)\s+(?:kholo|खोलो|khol do|खोल दो)\s+(?:aur|और)\s+/i, '')
    .replace(/\s+(?:open kar do|open kardo|ओपन करो|ओपन कर दो|खोल दीजिए|khol do)$/i, ' kholo')
    .trim();
  const s = q.toLowerCase();
  if (/^(?:isko samjhao|इसे समझाओ|ye error samjhao|यह एरर समझाओ)$/i.test(q))
    return { kind: 'explain', value: '' };
  if (
    /^(?:what(?:'s| is) on (?:my |the )?screen|describe (?:my |the )?screen|screen pe kya hai|स्क्रीन पर क्या है)$/i.test(
      q,
    )
  )
    return { kind: 'screen' };
  if (
    /^(?:pause|play|resume|toggle|पॉज़)(?: the)? (?:music|song|playback|spotify|media)$|^(?:music|गाना) (?:pause karo|चलाओ|रोको)$/i.test(
      q,
    )
  )
    return { kind: 'media', action: 'toggle' };
  if (/^(?:next|skip|previous|stop) (?:music|song|track|playback)$/i.test(q))
    return {
      kind: 'media',
      action: s.startsWith('stop') ? 'stop' : s.startsWith('previous') ? 'previous' : 'next',
    };
  const change = q.match(/^(rename|move)\s+(?:the )?(?:file )?(.+?)\s+to\s+(.+)$/i);
  if (change)
    return { kind: change[1].toLowerCase() === 'rename' ? 'rename' : 'move', name: change[2], to: change[3] };
  const find = q.match(/^(?:find|locate) (?:my |the )?file (.+)$/i);
  if (find) return { kind: 'find', name: find[1], to: '' };
  const devFile = q.match(
    /^(?:create|make) (?:a )?(?:new )?(python|javascript|typescript|html|css|markdown) file(?: (?:called |named )?(.+))?$/i,
  );
  if (devFile) {
    const ext = (
      {
        python: 'py',
        javascript: 'js',
        typescript: 'ts',
        html: 'html',
        css: 'css',
        markdown: 'md',
      } as Record<string, string>
    )[devFile[1].toLowerCase()];
    const base = (devFile[2] || 'main').replace(/ dot /gi, '.');
    return { kind: 'file', value: base.includes('.') ? base : base + '.' + ext, code: false };
  }
  if (
    /^(?:whatsapp message|(?:send |write |compose |draft )?(?:an? )?(?:message|msg|e-?mail))$/i.test(q) &&
    !/^e-?mail$/i.test(q)
  )
    return {
      kind: 'draft',
      name: '',
      compose: false,
      draft: { channel: /mail/i.test(q) ? 'email' : 'whatsapp', to: '', body: '', subject: '' },
    };
  if (
    /^(?:(?:open|launch|start|खोलो)\s+)?(?:gmail|e-?mail|mail|जीमेल|ईमेल)(?:\s+(?:kholo|khol do|खोलो|खोल दो|open karo))?$/.test(
      s,
    )
  )
    return { kind: 'open', app: 'gmail' };
  const codeName = String.raw`(?:v\.?\s*s\.?\s*code|visual studio code|वी\s*एस\s*कोड)`;
  const fileText = q
    .replace(new RegExp('^(?:open|launch)\\s+' + codeName + '[ ,]+(?:and\\s+)?', 'i'), '')
    .replace(new RegExp('\\s+(?:in|using|with)\\s+' + codeName + '$', 'i'), '');
  const file =
    fileText.match(
      /^(?:create|make|new)\s+(?:a\s+)?(?:new\s+)?(?:text\s+)?file(?:\s+(?:(?:called|named)\s+)?(.+))?$/i,
    ) ||
    fileText.match(/^(?:file|फाइल|फ़ाइल)\s+(?:(.+?)\s+)?(?:banao|बनाओ)$/i) ||
    fileText.match(/^(.+?)\s+(?:(?:naam ki|नाम की)\s+)?(?:file|फाइल|फ़ाइल)\s+(?:banao|बनाओ)$/i);
  if (file) {
    const value = (file[1] || 'Untitled').replace(/\s+(?:dot|डॉट)\s+/gi, '.').replace(/\s*\.\s*/g, '.');
    return { kind: 'file', value: value.includes('.') ? value : value + '.txt', code: fileText !== q };
  }
  if (
    /^(?:summari[sz]e|summary|सारांश|सार बताओ|summary batao)/i.test(q) ||
    /(?:सारांश|summary) (?:बताओ|दो|batao|do)$/i.test(q)
  )
    return { kind: 'summary', value: /[:\n]/.test(raw) ? raw.slice(raw.search(/[:\n]/) + 1).trim() : '' };
  if (
    /^(?:explain|समझाओ|code samjhao|कोड समझाओ)/i.test(q) ||
    /^(?:this |ye |यह )?(?:code|कोड) (?:samjhao|समझाओ)/i.test(q)
  )
    return { kind: 'explain', value: /[:\n]/.test(raw) ? raw.slice(raw.search(/[:\n]/) + 1).trim() : '' };
  if (/^(?:remind|set (?:a )?reminder|reminder|याद)|याद दिला|yaad dila|remind kar/i.test(q)) {
    const when = s.replace(
      /(?:^|\s)(एक|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस|पंद्रह|बीस|तीस|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty)(?=\s)/g,
      (_, w: string) =>
        ' ' +
        (
          {
            एक: 1,
            दो: 2,
            तीन: 3,
            चार: 4,
            पाँच: 5,
            पांच: 5,
            छह: 6,
            सात: 7,
            आठ: 8,
            नौ: 9,
            दस: 10,
            पंद्रह: 15,
            बीस: 20,
            तीस: 30,
            one: 1,
            two: 2,
            three: 3,
            four: 4,
            five: 5,
            six: 6,
            seven: 7,
            eight: 8,
            nine: 9,
            ten: 10,
            fifteen: 15,
            twenty: 20,
            thirty: 30,
          } as Record<string, number>
        )[w],
    );
    const after = when.match(/(\d+)\s*(minutes?|mins?|मिनट|hours?|घंटे|घंटा|ghante|seconds?|सेकंड)/);
    const at = when.match(/(?:at\s+)?(\d{1,2})(?::(\d\d))?\s*(am|pm|बजे|baje)?/);
    let time = 0;
    if (after)
      time =
        now.getTime() +
        Number(after[1]) *
          (/hour|घंट|ghante/.test(after[2]) ? 3600000 : /second|सेकंड/.test(after[2]) ? 1000 : 60000);
    else if (at && +at[1] < 24 && +(at[2] || 0) < 60) {
      const date = new Date(now);
      let h = +at[1];
      if (/pm|शाम|रात|shaam|raat/.test(s) && h < 12) h += 12;
      if (h === 12 && /am|सुबह/.test(s)) h = 0;
      date.setHours(h, +(at[2] || 0), 0, 0);
      if (date <= now || /tomorrow|कल|kal /.test(s)) date.setDate(date.getDate() + 1);
      time = date.getTime();
    }
    return time > now.getTime() && time - now.getTime() <= 2592000000
      ? { kind: 'remind', time, value: q }
      : { kind: 'unknown' };
  }
  if (
    /^(?:(?:send|write|draft|compose)\s+.*(?:whats?app|e-?mail|message|msg|text)|message |e-?mail |text |whatsapp (?!open|kholo|khol do|खोल)|मैसेज|ईमेल)|(?:को|ko)\s+(?:मैसेज|संदेश|message|whatsapp|email|ईमेल|मेल)/i.test(
      q,
    )
  )
    return message(request, contacts);
  const searchText = q
    .replace(/^(?:search|सर्च)\s+(?:on\s+)?google\s+(?:for\s+)?/i, 'search ')
    .replace(/\s+(?:on|in|using)\s+google$/i, '');
  const query = searchText.match(
    /^(?:(?:google|गूगल)\s+(?:pe|par|पर|पे)\s+)?(?:search(?: for)?|google|सर्च|खोजो|ढूंढो)\s+(?:(?:karo|करो)\s+)?(.+)$/i,
  );
  const end = searchText.match(
    /^(?:(?:google|गूगल)\s+(?:pe|par|पर|पे)\s+)?(.+?)\s+(?:search|सर्च|ढूंढो|खोजो)(?:\s+(?:karo|करो|कर))?$/i,
  );
  if (end && (/^(?:google|गूगल)\s+(?:pe|par|पर|पे)\s+/i.test(q) || /(?:karo|करो|कर|खोजो|ढूंढो)$/i.test(q)))
    return { kind: 'search', value: end[1] };
  if (query && !/^(?:kholo|khol do|open|खोलो|खोल दो|open karo)$/i.test(query[1]))
    return { kind: 'search', value: query[1] };
  const folder =
    q.match(
      /^(?:(?:create|make|new)\s+(?:a\s+)?(?:new\s+)?)?(?:folder|फोल्डर|फ़ोल्डर)\s+(?:(?:called|named|banao|बनाओ)\s+)?(.+?)\s*(?:banao|बनाओ)?$/i,
    ) || q.match(/^(.+?)\s+(?:(?:naam ka|नाम का)\s+)?(?:folder|फोल्डर|फ़ोल्डर)\s+(?:banao|बनाओ)$/i);
  if (folder) return { kind: 'folder', value: folder[1].trim() };
  if (/screenshot|स्क्रीनशॉट|स्क्रीन शॉट/i.test(q)) return { kind: 'screenshot' };
  if (/volume|sound|आवाज़|आवाज|वॉल्यूम|mute|म्यूट/.test(s)) {
    if (/mute|म्यूट/.test(s)) return { kind: 'volume', direction: 'mute' };
    if (/increase|up|louder|badha|बढ़ा|तेज/.test(s)) return { kind: 'volume', direction: 'up' };
    if (/lower|down|decrease|kam|कम|घटा/.test(s)) return { kind: 'volume', direction: 'down' };
  }
  const app = s
    .replace(/^(?:i want you to |could you just |just |now |go ahead and )/, '')
    .replace(/(?:,? (?:please|for me|right now|on my (?:pc|computer|desktop)|app|application))+$/, '')
    .replace(/^(open|launch) up /, '$1 ')
    .replace(/^(?:open|launch|start|खोलो|चलाओ)\s+(?:the\s+)?/, '')
    .replace(/\s+(?:open karo|open|kholo|khol do|खोलो|खोल दो|चलाओ)$/, '')
    .replace(/^(?:my )?(?:last |previous )?/, '')
    .replace(/ project$/, '');
  if (/^(google(?:\.com)?|गूगल)$/.test(app)) return { kind: 'open', app: 'google' };
  if (/^(whats ?app|व्हाट्सऐप|व्हाट्सएप|वॉट्सऐप|वाट्सएप)$/.test(app)) return { kind: 'open', app: 'whatsapp' };
  if (/^(youtube|यूट्यूब)$/.test(app)) return { kind: 'open', app: 'youtube' };
  if (new RegExp('^' + codeName + '$', 'i').test(app)) return { kind: 'open', app: 'code' };
  if (/^(calculator|कैलकुलेटर)$/.test(app)) return { kind: 'open', app: 'calculator' };
  if (/^(notepad|नोटपैड)$/.test(app)) return { kind: 'open', app: 'notepad' };
  const launcher =
    q.match(/^(?:open|launch|start|खोलो)\s+(.{1,84})$/i) ||
    q.match(/^(.{1,84})\s+(?:kholo|खोलो|open karo)$/i);
  if (launcher) return { kind: 'installed', name: launcher[1] };
  return { kind: 'unknown' };
}
