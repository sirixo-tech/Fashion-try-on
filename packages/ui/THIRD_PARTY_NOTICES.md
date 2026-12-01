# coss UI references

The opt-in admin appearance selectively adapts coss UI table-container positioning, semantic control styling, restrained surfaces and table typography. Existing SelfX/Base UI component implementations and public contracts are retained.

Upstream: https://github.com/cosscom/ui

The admin shell/workspace refinement also references the menu composition in `apps/ui/registry/default/particles/p-menu-1.tsx` at the pinned revision below. The existing SelfX sidebar, menu and mobile panel implementations are retained, with opt-in appearance and portal scoping; no complete upstream navigation package is copied.

Pinned source revision: `106c20b698cad8f7a3f549fd55747a641c8cfd40`

Reference files: `apps/ui/registry/default/ui/table.tsx`, `apps/ui/registry/default/ui/button.tsx`, and `apps/ui/registry/default/particles/p-table-7.tsx`.

Opt-in sized admin dialogs also adapt the header/panel/footer composition in `apps/ui/registry/default/ui/dialog.tsx` and `apps/ui/registry/default/particles/p-dialog-5.tsx` at the pinned revision. SelfX retains its existing Base UI focus/close contracts and uses native body scrolling.

The subsequent modal interaction refinement references `p-dialog-4.tsx` for unsaved-change confirmation and `p-collapsible-1.tsx` for progressive disclosure at the same revision. AlertDialog reuses Base UI's shared dialog popup parts. Motion, native scroll hints and existing SelfX notification integration are local adaptations.

The Activity range calendar also selectively adapts `apps/ui/registry/default/ui/calendar.tsx`, `apps/ui/registry/default/ui/popover.tsx`, `apps/ui/registry/default/particles/p-calendar-3.tsx` and `p-calendar-5.tsx` at the same pinned revision. SelfX imports, portal scoping, compatible composition and calendar styling are adapted locally. Month/year navigation reuses SelfX SelectMenu with the coss event adapter. Calendar interaction uses the separately MIT-licensed `@daypicker/react@10.0.2` dependency; its package license is retained with the installed package.

MIT License

Copyright (c) 2025 coss.com and Origin UI

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
