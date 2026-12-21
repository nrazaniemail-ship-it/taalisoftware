/**
 * Makes the embedded old sections look like the Center pages (same palette, card shape, buttons, inputs, switches, bars).
 * Injected into the iframe; the old app's own dark mode is kept only when the user chose it explicitly.
 */
export const LEGACY_THEME_CSS = `
:root:not([data-theme="dark"]){--bg:#f4f7fb!important;--card:#fff!important;--sub:#fafbfd!important;--ink:#172b4d!important;--mute:#5f6b7a!important;--line:#e8edf3!important;--navy:#fff!important;--pur:#fff!important;--grn:#fff!important;--dk:#fff!important;--cs:0 3px 14px rgb(22 45 68 / 3%)!important}
:root{--bgg:none!important;--acc2:var(--acc)!important}
html body{background:transparent!important}
:root[data-theme="dark"] body{background:var(--bg)!important}
.lc{border-radius:12px!important;box-shadow:var(--cs)!important;margin-bottom:16px!important}
.sc{border-radius:8px!important}
.ic,.mn,.ch,.ord button,.bkb,.circ{border-radius:8px!important}
.ic{background:color-mix(in srgb,var(--acc) 10%,var(--card))!important}
.lc.purple .ic,.lc.navy .ic,.lc.green .ic,.lc.purple .nb{background:color-mix(in srgb,var(--acc) 10%,var(--card))!important}
.lc>h2,.sc h3,.lt b{color:var(--ink);font-weight:700}
.lc>h2{font-size:1.05em}.anw>h2,.anw>.lh b{font-size:1.15em!important}
.mute,small{color:var(--mute)}
.seg button,.bt,.chip,.mu button{min-height:36px!important;padding:0 15px!important;border-radius:6px!important;border:1px solid #d9d9d9!important;background:#fff!important;box-shadow:none!important}
:root[data-theme="dark"] .seg button,:root[data-theme="dark"] .bt,:root[data-theme="dark"] .chip{background:var(--sub)!important;border-color:var(--line)!important}
.seg>button.on,.chip.on,.on,.go,.bt.go{background:var(--acc)!important;background-image:none!important;color:var(--on)!important;border-color:var(--acc)!important;box-shadow:none!important;font-weight:600}
input:not([type=file]):not([type=checkbox]):not([type=radio]):not([type=range]),select,textarea{border-radius:6px!important;min-height:36px!important;padding:4px 11px!important;border:1px solid #d9d9d9!important;background:var(--card)!important}
:root[data-theme="dark"] input,:root[data-theme="dark"] select,:root[data-theme="dark"] textarea{border-color:var(--line)!important}
input:focus,select:focus,textarea:focus{border-color:var(--acc)!important;box-shadow:0 0 0 2px color-mix(in srgb,var(--acc) 18%,transparent)!important;outline:0!important}
.tg{width:44px!important;height:22px!important;border-radius:11px!important;background:rgba(0,0,0,.25)!important}
.tg::after{top:2px!important;inset-inline-start:2px!important;width:18px!important;height:18px!important}
.tg.on{background:var(--acc)!important}.tg.on::after{inset-inline-start:calc(100% - 20px)!important;background:#fff!important}
.bar{height:8px!important;border-radius:4px!important;background:#f0f2f5!important}.bar.lg2{height:10px!important}.bar i{background:var(--acc)!important;border-radius:4px!important;box-shadow:none!important}.bar.g i{background:#52c41a!important}
.mb i{background:var(--acc)!important}
.big{background:none!important;-webkit-text-fill-color:currentColor!important;color:var(--ink)!important}
.bb{border-radius:8px!important;border-width:1px!important}
.ar,.fm .pt td{border-color:var(--line)!important}
summary{font-weight:600}
html body{font-size:calc(14px*var(--fs,1))!important;line-height:1.57!important}
.pg{min-height:28px!important;padding:0 11px!important;border-radius:6px!important;font-size:.86em!important;font-weight:500!important;border:1px solid transparent!important}
.pg.o{background:#fff7e6!important;color:#d46b08!important;border-color:#ffd591!important}
.pg.y{background:#fffbe6!important;color:#ad8b00!important;border-color:#ffe58f!important}
.pg.g{background:#f6ffed!important;color:#389e0d!important;border-color:#b7eb8f!important}
.ib{border-radius:6px!important;border-color:#d9d9d9!important;background:#fff!important}
.ib.ok{background:#52c41a!important;border-color:#52c41a!important;color:#fff!important}
:root[data-theme="dark"] .ib{background:var(--sub)!important;border-color:var(--line)!important}
.ck{width:22px!important;height:22px!important;border-radius:4px!important;border-width:1px!important;background:#fff!important}
details.lc>summary{padding:12px 16px!important;min-height:44px!important}
.lk{background:var(--bg)!important}.lk>*{max-width:420px}
#fab button{border-radius:22px!important;min-height:44px!important;box-shadow:0 6px 16px rgb(0 0 0 / 14%)!important;font-weight:600!important}
.bkb.fix{box-shadow:0 6px 16px rgb(0 0 0 / 14%)!important}
.pill{border-radius:6px!important;height:36px!important}
.lc.edit,.hl{outline-width:1px!important}
.cl{border-top-color:var(--line)!important}
a.sc.lnk{border-radius:8px!important}
.lh:hover .tl{text-decoration-color:var(--acc)}
::-webkit-scrollbar{width:8px;height:8px}::-webkit-scrollbar-thumb{background:#d0d5dd;border-radius:4px}
`;
