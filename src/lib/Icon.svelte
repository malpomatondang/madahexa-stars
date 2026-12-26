<script>
  let { name, size = 22 } = $props();
  const P = {
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.500v2.200M12 19.300v2.200M2.500 12h2.200M19.300 12h2.200M5.300 5.300l1.500 1.500M17.200 17.200l1.500 1.500M18.700 5.300l-1.500 1.500M6.800 17.200l-1.500 1.500"/>',
    moon: '<path d="M20 14.200A8.200 8.200 0 0 1 9.800 4 8.200 8.200 0 1 0 20 14.200z"/>',
    calendar: '<rect x="3.500" y="5" width="17" height="15.500" rx="3"/><path d="M3.500 10h17M8 2.800V6.500M16 2.800V6.500"/>',
    money: '<rect x="2.800" y="6" width="18.400" height="12.500" rx="3"/><circle cx="12" cy="12.250" r="2.700"/><path d="M6.200 12.250h.01M17.800 12.250h.01"/>',
    gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.200"/><circle cx="9" cy="17" r="2.200"/>',
    chat: '<path d="M20.500 11.700a8.300 8.300 0 0 1-12.200 7.300L3.500 20.500 5 15.900a8.300 8.300 0 1 1 15.500-4.200z"/>',
    bell: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 21h4"/>', mute: '<path d="M8 6.500A6 6 0 0 1 18 11v4M17 18.500H4.500l1.500-2V11M10 21h4M3.500 3.500l17 17"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>',
    left: '<path d="M14.500 5.500 8 12l6.500 6.500"/>', right: '<path d="M9.500 5.500 16 12l-6.500 6.500"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>'
  };
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html P[name]}</svg>
