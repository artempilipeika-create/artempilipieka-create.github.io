'use strict';
(() => {
  const languageNames = {ru:'Русский', lt:'Lietuvių', en:'English', pl:'Polski'};
  const cookie = 'mf_language';
  const contextual = ['title', 'aria-label', 'aria-description', 'placeholder', 'alt'];
  const skipText = 'script,style,textarea,input,code,pre,[contenteditable],[data-mf-no-translate]';
  const cyrillic = /[А-Яа-яЁё]/;
  const word = /[\p{L}]+/u;
  const joinedMeasure = /(?<![\p{L}\p{N}])(?:ЛДСП|ДСП|МДФ|ХДФ|ДВП|до)(?=\d)|\d(?=(?:мм|см|кг|шт|тыс|пог)(?!\p{L}))/giu;
  const slot = /\{(\d+)\}/g;
  const supported = value => Object.hasOwn(languageNames, value) ? value : 'ru';
  const escape = value => value.replace(/[|\\{}()[\]^$+*?.]/g, '\\$&');
  const originals = new WeakMap(), attributes = new WeakMap(), loaded = new Map();
  const pending = new Set(), seen = new Map();
  let selected = 'ru', version = 0, index = null, scheduled = false;

  function localeIndex({messages, templates}) {
    const lowercase = new Map(), patterns = new Map();
    for (const [source, target] of Object.entries(messages)) {
      if (!lowercase.has(source.toLowerCase())) lowercase.set(source.toLowerCase(), target);
    }
    for (const [source, target] of Object.entries(templates)) {
      const parts = source.split(slot), prefix = parts[0].match(word)?.[0] ?? '';
      const literals = parts.filter((_, n) => n % 2 === 0);
      const anchor = literals.reduce((a, b) => a.length >= b.length ? a : b).trim();
      if (!cyrillic.test(anchor) || anchor.length < 3 || parts.length > 9) continue;
      const pattern = new RegExp('^' + parts.map((p, i) => i % 2 ? '(.{1,160}?)' : escape(p)).join('') + '$', 'u');
      const order = parts.filter((_, i) => i % 2).map(Number);
      if (!patterns.has(prefix)) patterns.set(prefix, []);
      patterns.get(prefix).push({anchor, pattern, order, target});
    }
    for (const group of patterns.values()) group.sort((a, b) => b.anchor.length - a.anchor.length);
    return {messages, lowercase, patterns};
  }

  function phrase(value) {
    if (Object.hasOwn(index.messages, value)) return index.messages[value];
    const found = index.lowercase.get(value.toLowerCase());
    if (!found) return null;
    if (value === value.toUpperCase()) return found.toUpperCase();
    if (value === value.toLowerCase() && found !== found.toUpperCase()) {
      return found[0].toLowerCase() + found.slice(1);
    }
    return found;
  }

  function fragments(plain) {
    const words = [...plain.matchAll(/[\p{L}\p{N}]+/gu)];
    let result='', start=0;
    for (let i=0; i<words.length; i++) {
      if (!cyrillic.test(words[i][0])) continue;
      for (let end=Math.min(i+23,words.length-1); end>=i; end--) {
        let finish=words[end].index+words[end][0].length;
        if (finish-words[i].index>270) continue;
        let withPunctuation=finish;
        while (withPunctuation<plain.length && '.,!?;:°»)]'.includes(plain[withPunctuation])) withPunctuation++;
        let match=phrase(plain.slice(words[i].index,withPunctuation));
        if (match===null && finish!==withPunctuation) match=phrase(plain.slice(words[i].index,finish));
        else finish=withPunctuation;
        if (!match || /\{\d+\}/.test(match)) continue;
        result+=plain.slice(start,words[i].index)+match;
        start=finish;
        i=end;
        break;
      }
    }
    return result+plain.slice(start);
  }

  function translate(value, interpolate=true) {
    if (!index || typeof value!=='string' || !cyrillic.test(value)) return value;
    if (interpolate && seen.has(value)) return seen.get(value);
    const plain=value.trim().replace(/\s+/g,' ');
    let translated=phrase(plain);
    if (!translated && plain.includes(' · ')) translated=plain.split(' · ').map(part=>translate(part,interpolate)).join(' · ');
    if (!translated && interpolate && plain.length<=460) {
      const key=plain.match(word)?.[0]??'';
      for (const group of [index.patterns.get(key)??[],index.patterns.get('')??[]]) {
        for (const {anchor,pattern,order,target} of group) {
          if (!plain.includes(anchor)) continue;
          const match=pattern.exec(plain);
          if (!match) continue;
          translated=target.replace(slot,(_,n)=>translate(match[order.indexOf(Number(n))+1],false));
          break;
        }
        if (translated) break;
      }
    }
    if (!translated) translated=fragments(plain.replace(joinedMeasure,'$& '));
    const output=translated===plain ? value : value.match(/^\s*/)[0]+translated+value.match(/\s*$/)[0];
    if (interpolate) {
      if (seen.size>12000) seen.clear();
      seen.set(value,output);
    }
    return output;
  }

  function localizeText(node) {
    const parent=node.parentElement;
    if (!parent || parent.closest(skipText)) return;
    const before=node.data, original=originals.get(node);
    const source=original && original.target===before ? original.source : before;
    const after=translate(source);
    if (after===before) return;
    if (parent.tagName==='OPTION' && !parent.hasAttribute('value')) parent.value=parent.value;
    originals.set(node,{source,target:after});
    node.data=after;
  }

  function localizeAttributes(element) {
    if (element.closest('script,style,[data-mf-no-translate]')) return;
    for (const name of contextual) {
      const before=element.getAttribute(name);
      if (before===null) continue;
      let saved=attributes.get(element);
      const original=saved?.get(name);
      const source=original && original.target===before ? original.source : before;
      const after=translate(source);
      if (after===before) continue;
      if (!saved) attributes.set(element,saved=new Map());
      saved.set(name,{source,target:after});
      element.setAttribute(name,after);
    }
  }

  function localize(root) {
    if (root.nodeType===Node.TEXT_NODE) {
      localizeText(root);
      return;
    }
    if (root.nodeType!==Node.ELEMENT_NODE) return;
    localizeAttributes(root);
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{
      acceptNode(node) {
        return node.nodeType===Node.ELEMENT_NODE && node.matches('script,style,code,pre,[data-mf-no-translate]')
          ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      },
    });
    let node;
    while ((node=walker.nextNode())) {
      if (node.nodeType===Node.TEXT_NODE) localizeText(node);
      else localizeAttributes(node);
    }
  }

  function queue(node) {
    if (node.nodeType===Node.TEXT_NODE || node.nodeType===Node.ELEMENT_NODE) pending.add(node);
    if (scheduled || !pending.size) return;
    scheduled=true;
    queueMicrotask(() => {
      scheduled=false;
      const nodes=new Set(pending);
      pending.clear();
      for (const item of nodes) if (item.isConnected && !nodes.has(item.parentNode)) localize(item);
    });
  }

  function options(select, value=selected) {
    if (!select.options.length) {
      for (const [code,name] of Object.entries(languageNames)) {
        const option=new Option(name,code);
        option.setAttribute('data-mf-no-translate','');
        select.add(option);
      }
    }
    select.value=supported(value);
    return select;
  }

  function synchronizePickers() {
    for (const select of document.querySelectorAll('select[data-mf-guest-language]')) {
      options(select);
      if (select.dataset.mfBoundLanguage) continue;
      select.dataset.mfBoundLanguage='true';
      select.addEventListener('change',()=>apply(select.value));
    }
  }

  async function apply(value) {
    const next=supported(value), request=++version;
    selected=next;
    document.documentElement.lang=next;
    const secure=location.protocol==='https:' ? '; Secure' : '';
    document.cookie=cookie+'='+next+'; Path=/; Max-Age=31536000; SameSite=Lax'+secure;
    synchronizePickers();
    if (next==='ru') index=null;
    else {
      if (!loaded.has(next)) {
        const load=fetch('/ui/languages/'+next+'.json?v=20261211-material-prices').then(response=>{
          if (!response.ok) throw new Error('Language catalogue unavailable');
          return response.json();
        }).then(localeIndex);
        loaded.set(next,load);
        load.catch(()=>loaded.delete(next));
      }
      try {
        const dict=await loaded.get(next);
        if (request!==version) return;
        index=dict;
      } catch {
        if (request!==version) return;
        index=null;
      }
    }
    seen.clear();
    localize(document.documentElement);
    document.documentElement.dataset.languageReady=next;
    document.dispatchEvent(new Event('mf:language'));
  }

  function applyAccount(user) {
    return user?.language && user.language!==selected ? apply(user.language) : Promise.resolve();
  }

  function matches(value,query) {
    const normalize=label=>label.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
    return normalize(value+' '+translate(value)).includes(normalize(query));
  }

  window.MF_I18N={text:translate,matches,options,apply,applyAccount,get language(){return selected;}};
  const observer=new MutationObserver(records=>{
    if (!index && selected==='ru') return;
    for (const record of records) {
      if (record.type==='attributes' || record.type==='characterData') queue(record.target);
      else for (const node of record.addedNodes) queue(node);
    }
  });
  observer.observe(document.documentElement,{
    subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:contextual,
  });
  const preferred=document.documentElement.dataset.mfPreferredLanguage ||
    document.cookie.split(/;\s*/).find(part=>part.startsWith(cookie+'='))?.split('=')[1];
  apply(preferred);
})();
