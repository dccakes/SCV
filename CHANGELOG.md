# Changelog

## [0.6.0](https://github.com/dccakes/SCV/compare/oswp-v0.5.0...oswp-v0.6.0) (2027-01-02)


### Features

* add save-the-date RSVP and consistent event details ([#339](https://github.com/dccakes/SCV/issues/339)) ([0202eaf](https://github.com/dccakes/SCV/commit/0202eafa568b65d60ba17c214172edef8f65f22b))
* **authz:** make the viewer role a working read-only role ([#384](https://github.com/dccakes/SCV/issues/384)) ([def130f](https://github.com/dccakes/SCV/commit/def130fc540cd8d745b2c15c07c9bdb352a324ae))
* **mobile:** add an Android app for couples built around Etta ([#381](https://github.com/dccakes/SCV/issues/381)) ([84f6b50](https://github.com/dccakes/SCV/commit/84f6b50434c0d565e66b6ed4da94c2e68ced4418))
* **mood-board:** let couples collect and share wedding inspiration ([#379](https://github.com/dccakes/SCV/issues/379)) ([bb5b703](https://github.com/dccakes/SCV/commit/bb5b70333c1e884971de0e58bb398869c6514159))
* **self-fill:** add household notes and refine event layouts ([#333](https://github.com/dccakes/SCV/issues/333)) ([641284b](https://github.com/dccakes/SCV/commit/641284b15a11ed7a239e5c865595a27e1bd92c37))
* **wedding:** honor display preferences and Etta name ordering ([#337](https://github.com/dccakes/SCV/issues/337)) ([831dbba](https://github.com/dccakes/SCV/commit/831dbba7ba0c2d31364d3749d6caa14de55d1559))
* **wedding:** persist couple name order and event time format ([#364](https://github.com/dccakes/SCV/issues/364)) ([5b78809](https://github.com/dccakes/SCV/commit/5b7880925daa961d4c02e1fe4db94c8686d7791b))
* **workspaces:** support switching between wedding workspaces ([#328](https://github.com/dccakes/SCV/issues/328)) ([1458dc0](https://github.com/dccakes/SCV/commit/1458dc04a95b0d5f024d05886668ba0aa60b2317))


### Bug Fixes

* **auth:** preserve callback URLs through email verification ([#331](https://github.com/dccakes/SCV/issues/331)) ([845e0f5](https://github.com/dccakes/SCV/commit/845e0f59a7db6e39ac2feb531d29fe8cf580833f))
* **auth:** trust local browser origins for auth requests ([#327](https://github.com/dccakes/SCV/issues/327)) ([f943d3c](https://github.com/dccakes/SCV/commit/f943d3ca58be8826e8e9e1df0cf383fa4ac8f8a5))
* **communication-log:** hide stale RSVPs after invitation changes and refresh the log ([#322](https://github.com/dccakes/SCV/issues/322)) ([b0c1b4d](https://github.com/dccakes/SCV/commit/b0c1b4dca70cff5c61c53db8f88087575202b9bb))
* **forms:** show errors on invalid forms instead of freezing ([#378](https://github.com/dccakes/SCV/issues/378)) ([ac6a1d1](https://github.com/dccakes/SCV/commit/ac6a1d141683782efd723294d544159976e9c38b))
* **rsvp:** validate question and option ownership during submission ([#332](https://github.com/dccakes/SCV/issues/332)) ([da66723](https://github.com/dccakes/SCV/commit/da667236b1b2569b18e5c293df354b2550086c2b))
* **vendors:** enforce image ownership checks ([#334](https://github.com/dccakes/SCV/issues/334)) ([4be428f](https://github.com/dccakes/SCV/commit/4be428fc1d9aa6c172b39463fdad80f11b839480))
* **website:** show real previews for shared wedding links and pin Node 22 ([#375](https://github.com/dccakes/SCV/issues/375)) ([969e8a0](https://github.com/dccakes/SCV/commit/969e8a09e4ee96a9525bf64cc0d8bc3315625aba))


### Documentation

* **license:** align all license copy with AGPL-3.0 and add attribution terms ([#347](https://github.com/dccakes/SCV/issues/347)) ([bf0eee3](https://github.com/dccakes/SCV/commit/bf0eee37819ff788d53c7e0c7d3efe1b66edd1a5))
* make AGENTS.md the single source of truth for agents ([#376](https://github.com/dccakes/SCV/issues/376)) ([6c7022e](https://github.com/dccakes/SCV/commit/6c7022ebd88a72e78f07a8e57e6d9027f59abf4b))

## [0.5.0](https://github.com/dccakes/SCV/compare/oswp-v0.4.0...oswp-v0.5.0) (2026-12-06)


### Features

* **guest-list:** export guests, RSVPs and dietary answers as CSV; start Etta closed on phones ([#311](https://github.com/dccakes/SCV/issues/311)) ([e01d38e](https://github.com/dccakes/SCV/commit/e01d38e9b424ed045fe4543b998dcd4283d00ce6))
* **observability:** upgrade PostHog SDKs, move Etta to AI SDK v7 with AI observability, and fix self-signup onboarding ([#321](https://github.com/dccakes/SCV/issues/321)) ([3ce0b6e](https://github.com/dccakes/SCV/commit/3ce0b6ea2bd3768cd12ae344f272352881c3f1ae))


### Bug Fixes

* **auth:** upgrade better-auth to 1.6 and unblock /join self-registration ([#313](https://github.com/dccakes/SCV/issues/313)) ([3647b6d](https://github.com/dccakes/SCV/commit/3647b6d53ebabd029459a0ac986d39615f4c0a6b))
* **checklist:** bucket tasks by due date derived from event date ([#319](https://github.com/dccakes/SCV/issues/319)) ([fe3cead](https://github.com/dccakes/SCV/commit/fe3ceadb50085ce5a2b3c24e0d3f7129ff63cafe))
* **communication-log:** only log "Invitation sent" when the couple marks it sent ([#341](https://github.com/dccakes/SCV/issues/341)) ([5a4eb78](https://github.com/dccakes/SCV/commit/5a4eb781a5e0526123f28ead26b04bfb71cd8e6d))
* **fonts:** remove unused root Cormorant_Garamond instance ([#320](https://github.com/dccakes/SCV/issues/320)) ([e0d94a2](https://github.com/dccakes/SCV/commit/e0d94a226c893d72c1bfbf86278fb7846fcafe7f))
* **fonts:** self-host all fonts so builds never fetch Google Fonts ([#323](https://github.com/dccakes/SCV/issues/323)) ([35e41a2](https://github.com/dccakes/SCV/commit/35e41a2112c29f1e2c46fff65ea73f3ef87067bd))

## [0.4.0](https://github.com/dccakes/SCV/compare/oswp-v0.3.0...oswp-v0.4.0) (2026-11-05)


### Features

* add ACCOMMODATION vendor category ([#109](https://github.com/dccakes/SCV/issues/109)) ([ed25b0e](https://github.com/dccakes/SCV/commit/ed25b0e6f9c91ba32f25b18f27410852d4a501ed))
* add calendar "save the date" buttons to the Save the Date page ([#124](https://github.com/dccakes/SCV/issues/124)) ([a21df38](https://github.com/dccakes/SCV/commit/a21df383b2f81b8bd880cd89a8b408a3606f8e4d))
* add click-to-open modal for Voyager recommended stays ([#167](https://github.com/dccakes/SCV/issues/167)) ([87bd793](https://github.com/dccakes/SCV/commit/87bd793c267b55b9b919c4cb407f4faa89417f22))
* add household save-the-date invite flow ([#115](https://github.com/dccakes/SCV/issues/115)) ([95aa000](https://github.com/dccakes/SCV/commit/95aa000e73166f6c58c2be70292488ced7336b35))
* add read_pdf tool to Etta for vendor quote interpretation ([#95](https://github.com/dccakes/SCV/issues/95)) ([6e350e4](https://github.com/dccakes/SCV/commit/6e350e42b662ee78c70ca4f4ba73e0a7be1f46ae))
* add task and milestone planning system ([#114](https://github.com/dccakes/SCV/issues/114)) ([0d39d7c](https://github.com/dccakes/SCV/commit/0d39d7caf2e27dba932809c8bd97fa73228da027))
* add wedding website builder ([#104](https://github.com/dccakes/SCV/issues/104)) ([8e72d48](https://github.com/dccakes/SCV/commit/8e72d4886789f220cb73f6e640ddd6dbac42dead))
* **analytics:** backend-first PostHog instrumentation for app + templates ([#154](https://github.com/dccakes/SCV/issues/154)) ([0585528](https://github.com/dccakes/SCV/commit/05855281101b7314dfa4b2b2649da2c5535b3747))
* **auth:** add ALLOW_SIGNUPS flag and rate limiting ([#310](https://github.com/dccakes/SCV/issues/310)) ([d769690](https://github.com/dccakes/SCV/commit/d7696908fdde72a831cb905092319196b4afc4bd))
* **auth:** implement option-c invitation-aware invite handoff (OSW-82) ([#92](https://github.com/dccakes/SCV/issues/92)) ([5b3c122](https://github.com/dccakes/SCV/commit/5b3c122e83b73cda12322cf0cc3f81be6223ce85))
* **auth:** require email verification via OTP before sign-in ([#308](https://github.com/dccakes/SCV/issues/308)) ([117c9db](https://github.com/dccakes/SCV/commit/117c9db28c35668b06197feb37974bc0ebfafa8d))
* **budget:** add wedding budgeting section ([#193](https://github.com/dccakes/SCV/issues/193)) ([220c260](https://github.com/dccakes/SCV/commit/220c260e427f90bbc41c3381fe0d3fd9fc97b19d))
* **budget:** allocation chart, estimated vs actual, and payment schedule ([#202](https://github.com/dccakes/SCV/issues/202)) ([4dabc8f](https://github.com/dccakes/SCV/commit/4dabc8f64f23afa5e31a83f9899c21cb8bc8e9df))
* **budget:** make section cards collapsible ([#201](https://github.com/dccakes/SCV/issues/201)) ([be38be5](https://github.com/dccakes/SCV/commit/be38be5c8ed1db0655caae5985b2b8fa47b63484))
* **budget:** redesign budget page with category detail workspace ([#299](https://github.com/dccakes/SCV/issues/299)) ([57a458b](https://github.com/dccakes/SCV/commit/57a458b64fa73e113953addb2104aab850d96152))
* **bug:** fix rsvp close bug ([#271](https://github.com/dccakes/SCV/issues/271)) ([97b7600](https://github.com/dccakes/SCV/commit/97b760014f73418175cc4e559307583b84db8e8b))
* **checklist:** add loading skeleton to match other authenticated routes ([#217](https://github.com/dccakes/SCV/issues/217)) ([6321dbe](https://github.com/dccakes/SCV/commit/6321dbef1b40c8f43c8b3554ece058e0579169cb))
* **checklist:** lay tasks out as Now, Next and Later columns ([#305](https://github.com/dccakes/SCV/issues/305)) ([787bca9](https://github.com/dccakes/SCV/commit/787bca9c4fb208b7305bc8a02bd5c30a4f92cc34))
* **communication-log:** add communication log domain with unified timeline and manual notes ([#76](https://github.com/dccakes/SCV/issues/76)) ([c1323c2](https://github.com/dccakes/SCV/commit/c1323c2e55504d9149d84fe588b0c777e73708ec))
* **community:** landing page + docs fix for OSW-17 launch ([#73](https://github.com/dccakes/SCV/issues/73)) ([a91a7ab](https://github.com/dccakes/SCV/commit/a91a7aba316984ba7de932a130da4ecd7d4c3468))
* **dashboard:** add empty state to RsvpCard when no RSVP data exists ([#197](https://github.com/dccakes/SCV/issues/197)) ([4f36c76](https://github.com/dccakes/SCV/commit/4f36c76a301f2007231cd8121f9bf5ecd512345d))
* **dashboard:** make MiniStats tiles navigable links ([#188](https://github.com/dccakes/SCV/issues/188)) ([0757395](https://github.com/dccakes/SCV/commit/07573956c5e0e504a8d6f7b77faa745300fa60a3))
* **dashboard:** restructure Today around the countdown and next task ([#304](https://github.com/dccakes/SCV/issues/304)) ([56f2992](https://github.com/dccakes/SCV/commit/56f2992045592d7a4ef82f5a54e96424374221f0))
* **etta:** extend update_guest tool with address and tag support ([#94](https://github.com/dccakes/SCV/issues/94)) ([c8dee16](https://github.com/dccakes/SCV/commit/c8dee16a82af013463d9556257a169230919c251))
* **events:** add bulk guest management dialog for events ([#66](https://github.com/dccakes/SCV/issues/66)) ([d76bd1a](https://github.com/dccakes/SCV/commit/d76bd1adca1f766600b0c57b4c396ea18a1832ba))
* **guest-list:** active state on sort buttons in list toolbar ([#181](https://github.com/dccakes/SCV/issues/181)) ([cd576aa](https://github.com/dccakes/SCV/commit/cd576aa89cc87b4e7abcbabb2aed931857218bfe))
* **guest-list:** manage invitations and RSVP status from the guest pane ([#179](https://github.com/dccakes/SCV/issues/179)) ([e87c8cb](https://github.com/dccakes/SCV/commit/e87c8cbc4d70ffb5f230b512cba08ea025723451))
* **guests:** add attendance likelihood slider and estimated attendance ([#65](https://github.com/dccakes/SCV/issues/65)) ([59fa03d](https://github.com/dccakes/SCV/commit/59fa03df33b0342f8164b8728112251964f4b6ce))
* hide tagalongs on Save the Date page ([#161](https://github.com/dccakes/SCV/issues/161)) ([45c1939](https://github.com/dccakes/SCV/commit/45c1939d2fd168fa9662d8c431fd22626da0e4fa))
* **household-invite:** add "View our website" button to save-the-date invite ([#152](https://github.com/dccakes/SCV/issues/152)) ([2f26494](https://github.com/dccakes/SCV/commit/2f26494fbb903d1a2e18ddd1439f624b0fd2ad56))
* **household-invite:** shorten invite links to short DB-backed codes ([#140](https://github.com/dccakes/SCV/issues/140)) ([8680b59](https://github.com/dccakes/SCV/commit/8680b59918a11ba9c4a9bc06d715ea35cc16d13b))
* **household-invite:** theme invite card with the chosen website template ([#134](https://github.com/dccakes/SCV/issues/134)) ([34534f5](https://github.com/dccakes/SCV/commit/34534f55fda80b5bbffd993d50a9681ed1c7a7fe))
* **i18n:** install next-intl and wire up plugin ([#273](https://github.com/dccakes/SCV/issues/273)) ([571bd8d](https://github.com/dccakes/SCV/commit/571bd8d7573843fc89793880ecf35c78b8393eb9))
* **invite:** show couple save-the-date in shared link previews ([#125](https://github.com/dccakes/SCV/issues/125)) ([0b56dcb](https://github.com/dccakes/SCV/commit/0b56dcbfe8691b56b209d59551fc6d9565c0bbef))
* **marketing:** implement blog and marketing pages (OSW-70) ([#78](https://github.com/dccakes/SCV/issues/78)) ([bfd0893](https://github.com/dccakes/SCV/commit/bfd0893abdf5869e2cb193259b119f60ee827303))
* **messaging:** add Telegram bot integration with session summarization ([#96](https://github.com/dccakes/SCV/issues/96)) ([88d5153](https://github.com/dccakes/SCV/commit/88d515372691a5336a692cea2d20a8ff4cb9e56a))
* **nav:** add Checklist to sidebar navigation ([#170](https://github.com/dccakes/SCV/issues/170)) ([6b5ada5](https://github.com/dccakes/SCV/commit/6b5ada586474ac527009ca47228c6da627747538))
* **observability:** add OpenTelemetry tracing, logging, and error reporting via PostHog ([#300](https://github.com/dccakes/SCV/issues/300)) ([9dd9d85](https://github.com/dccakes/SCV/commit/9dd9d85e42eef377a4a9d54fcff08d698f0fb1ec))
* **og-metadata:** add dynamic og:image generation for wedding links ([#159](https://github.com/dccakes/SCV/issues/159)) ([9b54cc2](https://github.com/dccakes/SCV/commit/9b54cc2f8b3d9abac5f8153f6a7d274478cf478f))
* **paperclip:** add AI-native product principles ([#69](https://github.com/dccakes/SCV/issues/69)) ([94d71e3](https://github.com/dccakes/SCV/commit/94d71e3f3177ff64553a1181782e2da768a6a594))
* polish guest list concept b ui and docs ([#99](https://github.com/dccakes/SCV/issues/99)) ([cb835bc](https://github.com/dccakes/SCV/commit/cb835bcfab1528ac070e7f6d159bb175add5dc8d))
* **rsvp:** add RSVP toggle to wedding website page ([#160](https://github.com/dccakes/SCV/issues/160)) ([7332189](https://github.com/dccakes/SCV/commit/73321890feccc6e5c6166b12a67bd53fc8c296fd))
* **rsvps:** frontend RSVP flow, event RSVP settings, and dashboard visuals [OSW-65] ([#82](https://github.com/dccakes/SCV/issues/82)) ([d287796](https://github.com/dccakes/SCV/commit/d287796c27ae85cadafcbacdb3fe15e93716051c))
* **rsvp:** surface general questions editor and answers in current UI ([#211](https://github.com/dccakes/SCV/issues/211)) ([0848a15](https://github.com/dccakes/SCV/commit/0848a15c719e07492326b4b965fc55305de2292f))
* **seating:** add drag and drop seating chart builder ([#302](https://github.com/dccakes/SCV/issues/302)) ([8ce8289](https://github.com/dccakes/SCV/commit/8ce82892178ecd06eaecd66da8f421b2efda25e2))
* **settings:** implement OSW-11 rev5 approved scope with tests [OSW-72] ([#83](https://github.com/dccakes/SCV/issues/83)) ([c41d0f3](https://github.com/dccakes/SCV/commit/c41d0f3ae0673edcf97150cff9998e6d39b24da9))
* show couple's initials as favicon on wedding websites ([#168](https://github.com/dccakes/SCV/issues/168)) ([6d33fa4](https://github.com/dccakes/SCV/commit/6d33fa45a7d75d17d85a0ce423e64108362848dc))
* sort events by date on events page ([#106](https://github.com/dccakes/SCV/issues/106)) ([474292e](https://github.com/dccakes/SCV/commit/474292ef7f41bfc4e5111f7886d944397de95250))
* **templates:** add Voyage luxury destination-wedding template ([#121](https://github.com/dccakes/SCV/issues/121)) ([d055531](https://github.com/dccakes/SCV/commit/d0555315a8b6e389b58690b48268ffe6013eeb92))
* **ui:** restyle internal app, auth and marketing to Evergreen & Ivory ([#303](https://github.com/dccakes/SCV/issues/303)) ([2a794b2](https://github.com/dccakes/SCV/commit/2a794b29238fdfb8efe2be419a5fbeb222111922))
* use PhoneInput with country dropdown on household invite update form ([#122](https://github.com/dccakes/SCV/issues/122)) ([738e2f5](https://github.com/dccakes/SCV/commit/738e2f500159302300102e5e3dd259c15380e1b4))
* **vendor:** add vendor image gallery with website scraping ([#112](https://github.com/dccakes/SCV/issues/112)) ([e07148f](https://github.com/dccakes/SCV/commit/e07148f8473e60b6400f77b00fde2ba5cb1f1a2a))
* **vendors:** add category tabs and side-by-side quote comparison ([#306](https://github.com/dccakes/SCV/issues/306)) ([4fdedcc](https://github.com/dccakes/SCV/commit/4fdedcc5436e5e5a07f75197ee549d6fa137b3d2))
* **vendors:** add vendor ratings and OpenSpec workflows ([#113](https://github.com/dccakes/SCV/issues/113)) ([1757a0a](https://github.com/dccakes/SCV/commit/1757a0abe02228e2cc84490469c9c26073e8c59a))
* **vendors:** add welcoming empty state when no vendors exist ([#173](https://github.com/dccakes/SCV/issues/173)) ([b1b9fac](https://github.com/dccakes/SCV/commit/b1b9fac05d63f58d3c80ccb57c217c4411978e14))
* **vendors:** hide empty categories and add top-level add button ([#184](https://github.com/dccakes/SCV/issues/184)) ([4811920](https://github.com/dccakes/SCV/commit/481192064c1b7907ee8f854a3359cb1b50204263))
* **vendors:** implement vendor enrichment and Etta vendor tooling ([#100](https://github.com/dccakes/SCV/issues/100)) ([910b4ad](https://github.com/dccakes/SCV/commit/910b4ad058d6a74c0683c9d0f70a0a042ecfc202))
* **voyage:** add flight search section for MEX/PBC destinations ([#142](https://github.com/dccakes/SCV/issues/142)) ([23ab770](https://github.com/dccakes/SCV/commit/23ab7707e0627411c2989451b68fad22f8536b16))
* **voyage:** add hard-coded Puebla and Mexico travel guide bands ([#257](https://github.com/dccakes/SCV/issues/257)) ([50e3257](https://github.com/dccakes/SCV/commit/50e32577bdf3c5affe4ae8d66bd9291c4b218f8f))
* **voyage:** redesign home template to match Puebla editorial mockup ([#145](https://github.com/dccakes/SCV/issues/145)) ([d0f4ac7](https://github.com/dccakes/SCV/commit/d0f4ac7c03da6faa2eca065262df236d5bd08af2))
* **website:** add publish-website flow and gate save-the-date links ([#117](https://github.com/dccakes/SCV/issues/117)) ([89b2287](https://github.com/dccakes/SCV/commit/89b2287306b9902151a874f687f1a6b36ab05bd6))
* **website:** customizable header image, couple photos, and wedding party member photos/blurbs ([#120](https://github.com/dccakes/SCV/issues/120)) ([65bf39f](https://github.com/dccakes/SCV/commit/65bf39f438c17ec8b32355cf0539387364060793))
* **website:** recognize invited guests and password-protect the wedding site ([#139](https://github.com/dccakes/SCV/issues/139)) ([c76c5dc](https://github.com/dccakes/SCV/commit/c76c5dc7792a0b573629f2a8d5c79d1ac48d8657))
* **website:** wedding template plugin system + content sections ([#118](https://github.com/dccakes/SCV/issues/118)) ([0f86201](https://github.com/dccakes/SCV/commit/0f86201bd2dc58d6606bc09c2cb42b049909b185))
* **wedding:** show bride's name before groom's across the site ([#144](https://github.com/dccakes/SCV/issues/144)) ([30a7f7d](https://github.com/dccakes/SCV/commit/30a7f7dcab977afc21f4273f895ffd66a7e47059))


### Bug Fixes

* align events and vendors loading skeletons with current page layout ([#190](https://github.com/dccakes/SCV/issues/190)) ([7dfadb2](https://github.com/dccakes/SCV/commit/7dfadb2c3fb190733400888ce9c4e32f18795e93))
* **auth:** add Option C invite handoff regression coverage [OSW-86] ([#85](https://github.com/dccakes/SCV/issues/85)) ([6c85183](https://github.com/dccakes/SCV/commit/6c851833d9dbc3b6a651c80d72314cb59e1d7ca6))
* **auth:** auto-select first candidate scope instead of returning empty ([#64](https://github.com/dccakes/SCV/issues/64)) ([204ca02](https://github.com/dccakes/SCV/commit/204ca0287f58de974d21d71ba775de2470fd4f4d))
* **budget:** align loading skeleton with actual page structure ([#267](https://github.com/dccakes/SCV/issues/267)) ([734be17](https://github.com/dccakes/SCV/commit/734be1753c8bb446d0a276b6797a38fce4e50e20))
* **budget:** fix remaining stat tile when no budget target is set ([#213](https://github.com/dccakes/SCV/issues/213)) ([904da9b](https://github.com/dccakes/SCV/commit/904da9ba05f417772e9690639fb86cddd4befe8a))
* **budget:** hide orphan section count from empty state ([#220](https://github.com/dccakes/SCV/issues/220)) ([1b671eb](https://github.com/dccakes/SCV/commit/1b671ebd36c80db5eb8844251afa157409da374f))
* **budget:** preserve original refundedAt timestamp when editing expense ([#281](https://github.com/dccakes/SCV/issues/281)) ([8d9d174](https://github.com/dccakes/SCV/commit/8d9d174567480e6fa718c806a7f49ca0ca64fa07))
* **budget:** remove false success toast and misleading progress bar minimum ([#249](https://github.com/dccakes/SCV/issues/249)) ([3327a78](https://github.com/dccakes/SCV/commit/3327a78197e0404311b14f27948c7b6b53abdfa4))
* **budget:** replace hardcoded emerald colors with text-success design token ([#215](https://github.com/dccakes/SCV/issues/215)) ([d2ec214](https://github.com/dccakes/SCV/commit/d2ec2140c1b689ac15afa7352b63e6798c89f4f6))
* **budget:** replace truncated payments counter with show all/less toggle ([#218](https://github.com/dccakes/SCV/issues/218)) ([52bb11f](https://github.com/dccakes/SCV/commit/52bb11f3c52764c5f1e7ade4350c5f77ed55566a))
* **budget:** show "Saving..." on form submit buttons during pending mutations ([#272](https://github.com/dccakes/SCV/issues/272)) ([90330a8](https://github.com/dccakes/SCV/commit/90330a85ff52ac1efba9157e6762e6118f82e8ce))
* **budget:** upgrade Edit/Delete buttons in CategoryCard to Button component ([#275](https://github.com/dccakes/SCV/issues/275)) ([d44fd94](https://github.com/dccakes/SCV/commit/d44fd94a1a1ceeba16388fb301bdce78a492e29a))
* **budget:** warn when section budgets exceed overall target ([#283](https://github.com/dccakes/SCV/issues/283)) ([6037215](https://github.com/dccakes/SCV/commit/60372155aa7127e04d5e940ee66d2c9c0c4e94dd))
* **checklist:** add Clear filters action to filter-aware empty state ([#269](https://github.com/dccakes/SCV/issues/269)) ([f1b7ae4](https://github.com/dccakes/SCV/commit/f1b7ae489f14456f7a5ba9ad387c358b322c3a20))
* **checklist:** add helper text to months-before-wedding field in TaskDialog ([#290](https://github.com/dccakes/SCV/issues/290)) ([be0c464](https://github.com/dccakes/SCV/commit/be0c464b847630118bd3e16cd26324cebddc4471))
* **checklist:** add loading and disabled states to delete task dialog ([#286](https://github.com/dccakes/SCV/issues/286)) ([a03e7a5](https://github.com/dccakes/SCV/commit/a03e7a5e8161eb9ed2a571691d8c7f9b35731ef9))
* **checklist:** add mutation error feedback and fix category label display ([#199](https://github.com/dccakes/SCV/issues/199)) ([4c4ad7f](https://github.com/dccakes/SCV/commit/4c4ad7fb9eae39325795837471157da5bbf16bac))
* **checklist:** guard monthsBeforeWedding refines so empty input shows correct error ([#278](https://github.com/dccakes/SCV/issues/278)) ([403838c](https://github.com/dccakes/SCV/commit/403838cc2aaa7edfc93b8d957c4ba9cc6e385411))
* **checklist:** make milestone override radios keyboard-accessible ([#268](https://github.com/dccakes/SCV/issues/268)) ([58c2a5f](https://github.com/dccakes/SCV/commit/58c2a5f42d6c1b9a24822716072cbdad74c2f8d1))
* **checklist:** move Add Task button out of card title and remove Back to dashboard link ([#240](https://github.com/dccakes/SCV/issues/240)) ([923c4c3](https://github.com/dccakes/SCV/commit/923c4c3f0357fcf73e9c984993a2014643861b83))
* **dashboard:** add CTA link to TasksCard empty state for consistency ([#265](https://github.com/dccakes/SCV/issues/265)) ([bfe341c](https://github.com/dccakes/SCV/commit/bfe341cc45b5a9d0c7cafe88c13daf541be4e3b7))
* **dashboard:** add loading skeleton to BudgetCard to prevent empty-state flash ([#233](https://github.com/dccakes/SCV/issues/233)) ([7aca53e](https://github.com/dccakes/SCV/commit/7aca53e9d1a98c70e972735c3b2a77828888698e))
* **dashboard:** remove misplaced Invite collaborators CTA from RSVP card ([#185](https://github.com/dccakes/SCV/issues/185)) ([6d16879](https://github.com/dccakes/SCV/commit/6d1687987f2cb1c69711dd7904071dc9f988821b))
* **dashboard:** remove non-functional placeholder topbar buttons ([#175](https://github.com/dccakes/SCV/issues/175)) ([0803f68](https://github.com/dccakes/SCV/commit/0803f688ffc6cfca8a68ab8b8fbc5ec79e63781b))
* **dashboard:** replace div with main landmark for screen reader accessibility ([#232](https://github.com/dccakes/SCV/issues/232)) ([7e89091](https://github.com/dccakes/SCV/commit/7e89091c967a905312e268ec8d0bb3e641df5fa6))
* **dashboard:** replace fake hardcoded milestones with real event data ([#126](https://github.com/dccakes/SCV/issues/126)) ([b9db25f](https://github.com/dccakes/SCV/commit/b9db25f3839176c364d1ba71bbf46e72f9a6fcf7))
* **dashboard:** replace fake placeholder data with honest empty states ([#128](https://github.com/dccakes/SCV/issues/128)) ([4f7bfff](https://github.com/dccakes/SCV/commit/4f7bffffa822e593b2e2262eae8fa8c1751ab7e2))
* **dashboard:** replace fake vendor placeholders with proper empty state ([#123](https://github.com/dccakes/SCV/issues/123)) ([71f11f5](https://github.com/dccakes/SCV/commit/71f11f5ce3a2aadf540ae3e40c63c4bef7a048ac))
* **dashboard:** replace hardcoded BudgetCard empty state with live budget data ([#210](https://github.com/dccakes/SCV/issues/210)) ([5e2e049](https://github.com/dccakes/SCV/commit/5e2e049429a06c1b1b34167538d2405611997514))
* **dashboard:** replace stale loading skeleton with current layout structure ([#212](https://github.com/dccakes/SCV/issues/212)) ([5646b95](https://github.com/dccakes/SCV/commit/5646b9532c80e044a934801450db873c69893129))
* **dashboard:** show real vendor count and status in VendorsCard ([#180](https://github.com/dccakes/SCV/issues/180)) ([95cac88](https://github.com/dccakes/SCV/commit/95cac88280f09ec826b733fede42343b83fcb7d6))
* **errors:** add missing route-level error boundaries for checklist, guest-list, and settings ([#247](https://github.com/dccakes/SCV/issues/247)) ([f5cc08f](https://github.com/dccakes/SCV/commit/f5cc08f8df3ba210afd1eaf09825a54a389ac67a))
* **errors:** replace raw button elements with Button component in error boundaries ([#239](https://github.com/dccakes/SCV/issues/239)) ([f31014b](https://github.com/dccakes/SCV/commit/f31014bc99209cd16d0df238fdbab074cc200f34))
* etta pdf parsing for quote reads ([#101](https://github.com/dccakes/SCV/issues/101)) ([cf4d57e](https://github.com/dccakes/SCV/commit/cf4d57e62cad4c5f32c570fdeb0951936f1b6e3e))
* **etta:** make Etta sidebar and AI button work on mobile ([#68](https://github.com/dccakes/SCV/issues/68)) ([27ce8ae](https://github.com/dccakes/SCV/commit/27ce8ae15105ffa3e2abc8f8f74e2371cf8056b2))
* **events:** align empty state with design language ([#187](https://github.com/dccakes/SCV/issues/187)) ([dd0d918](https://github.com/dccakes/SCV/commit/dd0d9187daa3dd568f86c9bbc02af87e79d1519c))
* **events:** align loading skeleton with actual card and action bar layout ([#254](https://github.com/dccakes/SCV/issues/254)) ([cd26726](https://github.com/dccakes/SCV/commit/cd2672682225ef3758db1053c8a0e1d340e9aa59))
* **events:** replace developer text in RSVP context banner with user-friendly copy ([#222](https://github.com/dccakes/SCV/issues/222)) ([29f0df7](https://github.com/dccakes/SCV/commit/29f0df726138b161d78c789a98db9cffa7c0abfc))
* **events:** replace hardcoded Tailwind colors with design system tokens ([#198](https://github.com/dccakes/SCV/issues/198)) ([baf7809](https://github.com/dccakes/SCV/commit/baf78097a6ea50921b2cda799cceff9dcf9f4f6f))
* **events:** use ClipboardList icon for RSVP Questions to distinguish it from Edit ([#270](https://github.com/dccakes/SCV/issues/270)) ([5a6fd16](https://github.com/dccakes/SCV/commit/5a6fd16c6bbe019bff2de7494764d823a5f0578b))
* extend button link url limit to 1000 characters ([#174](https://github.com/dccakes/SCV/issues/174)) ([8a2019a](https://github.com/dccakes/SCV/commit/8a2019a92cae4af188dbe509f18ce1b91d738f0e))
* **forms:** replace hardcoded pink/white color tokens in event date and time inputs ([#195](https://github.com/dccakes/SCV/issues/195)) ([cead795](https://github.com/dccakes/SCV/commit/cead7956610153ef6f5f8104d58cce97c4dd41bb))
* **guest-list:** make search/action toolbar responsive on mobile ([#196](https://github.com/dccakes/SCV/issues/196)) ([a49b08d](https://github.com/dccakes/SCV/commit/a49b08df2f41d0164fe134af805d8094162e82a0))
* **guest-list:** remove redundant party count from guest card footer ([#276](https://github.com/dccakes/SCV/issues/276)) ([bffebe6](https://github.com/dccakes/SCV/commit/bffebe6731c555eb1429f00fc29ae595271717c3))
* **guest-list:** render invite link panel below button instead of beside it ([#262](https://github.com/dccakes/SCV/issues/262)) ([093a79c](https://github.com/dccakes/SCV/commit/093a79cbe9b61ee0e9d12b55f581787001725bd0))
* **guest-list:** replace bare Suspense fallback with shared skeleton component ([#133](https://github.com/dccakes/SCV/issues/133)) ([f356835](https://github.com/dccakes/SCV/commit/f35683580702602cfe62883058f99e8db0684aaa))
* **guest-list:** replace stale table skeleton with card-based loading state ([#130](https://github.com/dccakes/SCV/issues/130)) ([f7dc5ad](https://github.com/dccakes/SCV/commit/f7dc5ad2a77fd27017f409e25c77dbe851b6d144))
* **guest-list:** restore Add Guest and Import Guests actions ([#88](https://github.com/dccakes/SCV/issues/88)) ([f69bcc6](https://github.com/dccakes/SCV/commit/f69bcc650f3e40023edc529ec6d45825b75cb695))
* **guest-list:** show filtered household count in toolbar when filters are active ([#277](https://github.com/dccakes/SCV/issues/277)) ([5f91863](https://github.com/dccakes/SCV/commit/5f91863a0d01ad81da32f6f1fef890eb5ddc99a0))
* **guest-list:** show GuestsView instead of NoGuestsView when event filter has no matches ([#248](https://github.com/dccakes/SCV/issues/248)) ([8b17987](https://github.com/dccakes/SCV/commit/8b1798727cb29e176cad339f5f0f03e6a575015c))
* **guest-list:** show party name in delete confirmation dialog ([#129](https://github.com/dccakes/SCV/issues/129)) ([9aa09b3](https://github.com/dccakes/SCV/commit/9aa09b32807799297613b8b46ae80fa6135649cf))
* **guest-list:** sort and drawer title use primary contact instead of guests[0] ([#242](https://github.com/dccakes/SCV/issues/242)) ([b5bd1ad](https://github.com/dccakes/SCV/commit/b5bd1ad041303304ea6b47b8e05dbe6665de478e))
* improve event card layout when Etta panel is open ([#107](https://github.com/dccakes/SCV/issues/107)) ([38075b3](https://github.com/dccakes/SCV/commit/38075b3af2e6502a253ba70f1112172e9f5f1c02))
* inherit wedding favicon on RSVP page ([#208](https://github.com/dccakes/SCV/issues/208)) ([e9449f6](https://github.com/dccakes/SCV/commit/e9449f6639a16c049fa7077fc8fc98a18d329ab0))
* **invites:** add prisma migration to table ([#62](https://github.com/dccakes/SCV/issues/62)) ([d880a92](https://github.com/dccakes/SCV/commit/d880a92b46255c44c2193d5a895a8d04a9c81daf))
* **join:** replace hardcoded color classes with design system tokens on self-fill page ([#178](https://github.com/dccakes/SCV/issues/178)) ([8f764a1](https://github.com/dccakes/SCV/commit/8f764a1432dcc3bab501d9ea5494fc1ef10a21ab))
* keep RSVP form text boxes white in dark mode ([#206](https://github.com/dccakes/SCV/issues/206)) ([01b48db](https://github.com/dccakes/SCV/commit/01b48dbec5bc95d9185cfa8d89173a611c4b2cb9))
* **marketing:** correct stale tech stack copy on homepage ([#166](https://github.com/dccakes/SCV/issues/166)) ([053b522](https://github.com/dccakes/SCV/commit/053b5220146a74458ee34bccd5fd0cb475aabb93))
* **metadata:** use root title template and add missing page metadata ([#251](https://github.com/dccakes/SCV/issues/251)) ([84eb4b3](https://github.com/dccakes/SCV/commit/84eb4b324ecdfd0e377130b3dc9b57b4b8382377))
* **nav:** Hide Website from sidebar navigation until feature is built (OSW-98) ([#89](https://github.com/dccakes/SCV/issues/89)) ([9a30748](https://github.com/dccakes/SCV/commit/9a307488a981a343e9d0cc10a25ef82db6de063d))
* **nav:** remove duplicate Guest List / RSVPs sidebar link ([#119](https://github.com/dccakes/SCV/issues/119)) ([a8979fd](https://github.com/dccakes/SCV/commit/a8979fd4bb3eeac5b0ffd936799a5249acbb1324))
* **not-found:** align 404 page with app design language and remove dead link ([#284](https://github.com/dccakes/SCV/issues/284)) ([584bcf9](https://github.com/dccakes/SCV/commit/584bcf99965c27c3671e7b00f2fcfc44ddfe3af3))
* **onboarding:** align NamesForm heading and button copy with brand language ([#221](https://github.com/dccakes/SCV/issues/221)) ([1691605](https://github.com/dccakes/SCV/commit/16916056bb3eaf80ab962d5c300905a841c2a21a))
* **onboarding:** replace pink debug bar with proper app header ([#171](https://github.com/dccakes/SCV/issues/171)) ([c6fff5b](https://github.com/dccakes/SCV/commit/c6fff5b0ce14975c9647a7833248fae6e702bfaf))
* **phone-input:** add country search and fix scroll UX ([#105](https://github.com/dccakes/SCV/issues/105)) ([08bc200](https://github.com/dccakes/SCV/commit/08bc2002987e88aa238f085a449fc4d1ec94152e))
* preserve edits to multiple household members ([#116](https://github.com/dccakes/SCV/issues/116)) ([01193df](https://github.com/dccakes/SCV/commit/01193dfa2627a5420be64fb3f915e817e339ea94))
* remove misleading live-clock from countdown hero; fix flaky DNS mock in scraper tests ([#148](https://github.com/dccakes/SCV/issues/148)) ([edd0f79](https://github.com/dccakes/SCV/commit/edd0f79a5c6874a2949c14bbe2fd61d1499fa55e))
* replace window.alert() with toast.error() in form error handlers ([#137](https://github.com/dccakes/SCV/issues/137)) ([15dfd62](https://github.com/dccakes/SCV/commit/15dfd6253d8ee2ac254c77393663404f3c3aaef1))
* **rsvp:** attribute guest-less answers to the household primary contact ([#209](https://github.com/dccakes/SCV/issues/209)) ([db1998e](https://github.com/dccakes/SCV/commit/db1998e359ef12bfd6a7b164968960f9910ef4e1))
* **rsvp:** make guest invitation search work for unauthenticated guests ([#132](https://github.com/dccakes/SCV/issues/132)) ([f7189e4](https://github.com/dccakes/SCV/commit/f7189e43b0a34e3b22f64e51d6020fe8552a837b))
* **rsvp:** match full names in public RSVP search without a token ([#207](https://github.com/dccakes/SCV/issues/207)) ([be55c57](https://github.com/dccakes/SCV/commit/be55c57774f813553a827b7e9cc447613fbbfa2e))
* **rsvp:** normalize RSVP page title — use & separator, add null safety, fix fallback ([#255](https://github.com/dccakes/SCV/issues/255)) ([7264369](https://github.com/dccakes/SCV/commit/726436995c085224602cc5b5a4cbff871489bb85))
* **settings:** add loading skeleton to match other authenticated page routes ([#235](https://github.com/dccakes/SCV/issues/235)) ([1ea50b3](https://github.com/dccakes/SCV/commit/1ea50b36b02a63ccab294f303fb84dfaee8f1a18))
* **settings:** disable Save button when wedding settings form is unmodified ([#224](https://github.com/dccakes/SCV/issues/224)) ([d67ea54](https://github.com/dccakes/SCV/commit/d67ea54c5103561ba386b183e01874636ebdd360))
* **settings:** reduce h3 subsection size to create clear heading hierarchy ([#237](https://github.com/dccakes/SCV/issues/237)) ([636b562](https://github.com/dccakes/SCV/commit/636b5623a08a5f201936c57a307bb6a367f15ffb))
* **settings:** replace inline feedback blocks with sonner toasts in WeddingSettingsForm ([#176](https://github.com/dccakes/SCV/issues/176)) ([30aa275](https://github.com/dccakes/SCV/commit/30aa2753bd5af641c19d544ea12ea85ff7593233))
* **settings:** replace raw select elements with Select component in member dialogs ([#189](https://github.com/dccakes/SCV/issues/189)) ([ab550a8](https://github.com/dccakes/SCV/commit/ab550a8a4ed3e7528df454bfef046b073bd3a653))
* standardize phone input and enforce e.164 validation ([#98](https://github.com/dccakes/SCV/issues/98)) ([463205d](https://github.com/dccakes/SCV/commit/463205d0f839f3d0c984769fc2f587aac9893aeb))
* surface error on duplicate image upload filename ([#153](https://github.com/dccakes/SCV/issues/153)) ([7d6f9d7](https://github.com/dccakes/SCV/commit/7d6f9d7d080ef5f9dc1a1bdd251f82904b2778ed))
* **tags:** sync modal state on open and invalidate cache after mutations ([#67](https://github.com/dccakes/SCV/issues/67)) ([2b83418](https://github.com/dccakes/SCV/commit/2b8341872f1092b3d95cc7217b2b66fda09a152a))
* **vendor:** change website input type from url to text so normalizeWebsite runs ([#264](https://github.com/dccakes/SCV/issues/264)) ([04b31ce](https://github.com/dccakes/SCV/commit/04b31ce0a84501c4bd1e240f29fe060dfd0c5a9e))
* **vendor:** improve error handling and normalize website URLs on create ([#110](https://github.com/dccakes/SCV/issues/110)) ([97111f7](https://github.com/dccakes/SCV/commit/97111f71646f75e26d78afd3abe6847b59b69326))
* **vendor:** pass currency to QuoteForm so price label reflects configured currency ([#291](https://github.com/dccakes/SCV/issues/291)) ([51a9eb0](https://github.com/dccakes/SCV/commit/51a9eb0aedf79352e5326ee5c4ce0bc9542bf1fd))
* **vendor:** replace window.confirm with AlertDialog for delete confirmation ([#127](https://github.com/dccakes/SCV/issues/127)) ([134ae3c](https://github.com/dccakes/SCV/commit/134ae3cdddc2b449482edf4d5f2ffc3480173770))
* **vendors:** remove duplicate page title h1 from VendorList ([#172](https://github.com/dccakes/SCV/issues/172)) ([6a03a93](https://github.com/dccakes/SCV/commit/6a03a93d56afac97cd3a4a3a560a42ab8285a72b))
* **vendors:** strip vendorId from Prisma update data payload ([#91](https://github.com/dccakes/SCV/issues/91)) ([d5cd4ec](https://github.com/dccakes/SCV/commit/d5cd4ecbb77859248ee32d8f0b377292d146d7e8))
* **vendors:** use cache invalidation so dashboard VendorsCard stays in sync after vendor changes ([#274](https://github.com/dccakes/SCV/issues/274)) ([7dce2cb](https://github.com/dccakes/SCV/commit/7dce2cb399f85f595ae256155675f84c94d88bb5))
* **vendors:** use wedding budget currency instead of hardcoded USD ([#219](https://github.com/dccakes/SCV/issues/219)) ([25890d5](https://github.com/dccakes/SCV/commit/25890d5bc4a91419a09335bc87d095f160b6510b))
* **website:** add loading skeleton to match other authenticated page routes ([#263](https://github.com/dccakes/SCV/issues/263)) ([1db2328](https://github.com/dccakes/SCV/commit/1db232889cbf2809b2025ea8d783961720ac27af))
* **website:** correct published site URL — add missing /w/ path prefix ([#259](https://github.com/dccakes/SCV/issues/259)) ([c47fdb7](https://github.com/dccakes/SCV/commit/c47fdb722b6d840c2915ad1b224d75ff40948e41))
* **website:** mask guest password field and add show/hide toggle ([#230](https://github.com/dccakes/SCV/issues/230)) ([01f0bbb](https://github.com/dccakes/SCV/commit/01f0bbb6feebba1416b5d4b569bf334e89dd4195))
* **website:** replace developer-facing copy in hero editor with user-facing copy ([#266](https://github.com/dccakes/SCV/issues/266)) ([be00e13](https://github.com/dccakes/SCV/commit/be00e13448693ce77e218b0d6d3e1d894feccb97))


### Documentation

* add Community section to README with GitHub Discussions links ([#70](https://github.com/dccakes/SCV/issues/70)) ([7237174](https://github.com/dccakes/SCV/commit/72371748866fa1e857d7a2c362cd0fa20d0365af))
* add OSW-77 invite acceptance investigation memo ([#84](https://github.com/dccakes/SCV/issues/84)) ([87248f8](https://github.com/dccakes/SCV/commit/87248f84d7c870743c5717375961d2e4768f04d8))
* **demo:** add live demo site to README [OSW-16] ([#77](https://github.com/dccakes/SCV/issues/77)) ([ff1c3d1](https://github.com/dccakes/SCV/commit/ff1c3d1a289b47f508b0248bf7494dcacdcdecf2))
* **design:** add DESIGN.md — OSWP design system [OSW-54] ([#74](https://github.com/dccakes/SCV/issues/74)) ([25b2c1a](https://github.com/dccakes/SCV/commit/25b2c1a19655da152ca4afb4b381a82c2ccc3440))


### Code Refactoring

* clean up guest list empty state and remove dead code ([#177](https://github.com/dccakes/SCV/issues/177)) ([98477ae](https://github.com/dccakes/SCV/commit/98477ae63c71a462eb784a0f5ee859c23d7aecab))
* **event:** migrate write mutations to event-management boundary [OSW-24] ([#75](https://github.com/dccakes/SCV/issues/75)) ([1ae1d10](https://github.com/dccakes/SCV/commit/1ae1d10dcc5d22039d8375859bccccf44579f0fe))
* **household-invite:** serve household save-the-date at /save-the-date ([#155](https://github.com/dccakes/SCV/issues/155)) ([6790491](https://github.com/dccakes/SCV/commit/679049150aad14177d70191643e491a71a0a66bb))
* normalize @/ path alias to ~/ in all active files ([#216](https://github.com/dccakes/SCV/issues/216)) ([f54d104](https://github.com/dccakes/SCV/commit/f54d1040936736338897ed44a54800df7d7ae1ee))
* replace window.confirm with AlertDialog for quote and file deletion ([#138](https://github.com/dccakes/SCV/issues/138)) ([9ee236d](https://github.com/dccakes/SCV/commit/9ee236d655fd54a3e1e820dbaea8f029cf96fd73))
* **repo:** refactor RSVP + household app services to repository APIs [OSW-26] ([#71](https://github.com/dccakes/SCV/issues/71)) ([7782a03](https://github.com/dccakes/SCV/commit/7782a03b2328d52c63edc24752a83b169ba56b6c))
* **template:** fix blank invitations and expand Voyage wedding pages ([#298](https://github.com/dccakes/SCV/issues/298)) ([31a451b](https://github.com/dccakes/SCV/commit/31a451b059c654d3ef7f5b326bf0ae910c306b12))
* **website:** move domain-boundary orchestration to app layer ([#72](https://github.com/dccakes/SCV/issues/72)) ([917b916](https://github.com/dccakes/SCV/commit/917b916a66befc34507a42f7022ebd322c6ab149))

## [0.3.0](https://github.com/dccakes/SCV/compare/oswp-v0.2.0...oswp-v0.3.0) (2026-04-06)


### Features

* add table view mode for guest list display ([#47](https://github.com/dccakes/SCV/issues/47)) ([143f659](https://github.com/dccakes/SCV/commit/143f6593c6d946a0361c14f4637bb6b03cf31629))
* add wedding settings page and show location on dashboard ([#50](https://github.com/dccakes/SCV/issues/50)) ([d848e0b](https://github.com/dccakes/SCV/commit/d848e0b62dc241db3a754b36552d2fa5e007fedf))
* **auth:** add dynamic Vercel deployment URLs to auth trusted origins([#27](https://github.com/dccakes/SCV/issues/27)) ([0c1e4ad](https://github.com/dccakes/SCV/commit/0c1e4ad92cda1296780c31c1f81ddb66c9304df3))
* **auth:** add email service integration with OTP, password reset, and verification ([#48](https://github.com/dccakes/SCV/issues/48)) ([b32825f](https://github.com/dccakes/SCV/commit/b32825f3ef071ca37ed3b35f5f168a7cc610f2a1))
* **auth:** add organization-scoped permissions and settings members visibility ([#52](https://github.com/dccakes/SCV/issues/52)) ([60bab22](https://github.com/dccakes/SCV/commit/60bab22b04b499b77583350ddec243fb8525f3d2))
* **ci:** add GitHub Action for pull request tests ([#20](https://github.com/dccakes/SCV/issues/20)) ([44353ca](https://github.com/dccakes/SCV/commit/44353cafcebe8cce3f4e8e794dc136c86ccee0f3))
* cleanup ([#16](https://github.com/dccakes/SCV/issues/16)) ([9e1b6d3](https://github.com/dccakes/SCV/commit/9e1b6d3bf0716de5d90d4fa0602b8939aca5c6d7))
* **db:** inroduce wedding domain ([#11](https://github.com/dccakes/SCV/issues/11)) ([e19507c](https://github.com/dccakes/SCV/commit/e19507cfa81ebc23240d8111bd6175535b3ce842))
* **docs:** implement phase 5 - cleanup old routers and create comprehensive documentation ([#8](https://github.com/dccakes/SCV/issues/8)) ([28d512e](https://github.com/dccakes/SCV/commit/28d512ef38af49ef705710b4e5b47908a6915fc1))
* **etta:** add AI wedding agent with dual-persona chat interface ([#51](https://github.com/dccakes/SCV/issues/51)) ([2bbda9d](https://github.com/dccakes/SCV/commit/2bbda9d4202a7f980b96302b117366cb10b58dc5))
* **events:** feature/event crud ([#13](https://github.com/dccakes/SCV/issues/13)) ([b781417](https://github.com/dccakes/SCV/commit/b78141799c7c90a584cc1f379f1d3ebf7302ac7e))
* **guest:** Improve guest search filtering with case-insensitive full name matching ([#37](https://github.com/dccakes/SCV/issues/37)) ([3bbacc4](https://github.com/dccakes/SCV/commit/3bbacc4590eb99fb3ddd2c16070cbd8c185f1417))
* **guests:** add CSV bulk import for guests with validation and preview ([#31](https://github.com/dccakes/SCV/issues/31)) ([789a35e](https://github.com/dccakes/SCV/commit/789a35edbd34c8c3b5b4c1a824738bdf517be5f6))
* **guests:** add guest filtering by tag and country, improve vendor UI ([#39](https://github.com/dccakes/SCV/issues/39)) ([1283967](https://github.com/dccakes/SCV/commit/128396778482c61281fb32e32e9b21771820a04c))
* **guests:** add tag-along guest support with transaction-based operations ([#35](https://github.com/dccakes/SCV/issues/35)) ([04984f0](https://github.com/dccakes/SCV/commit/04984f0d621114e679471410b608c5745f1072b3))
* **guests:** clenaup guest drawer display edit ([#32](https://github.com/dccakes/SCV/issues/32)) ([0b91e0a](https://github.com/dccakes/SCV/commit/0b91e0a3f003fec64ddf3ab1d25eef9bf0ddba49))
* **guests:** delete household functionality to guest detail panel ([#38](https://github.com/dccakes/SCV/issues/38)) ([0b7b59e](https://github.com/dccakes/SCV/commit/0b7b59e89fde2e08d1ab00878f33f3d81afb68dd))
* **guests:** make lastName optional for guests ([#41](https://github.com/dccakes/SCV/issues/41)) ([46d57c3](https://github.com/dccakes/SCV/commit/46d57c37f82a449139aba7604c1e2862e7867e87))
* **guests:** update add guest form ([#12](https://github.com/dccakes/SCV/issues/12)) ([ab6b51a](https://github.com/dccakes/SCV/commit/ab6b51a56a363e09b159c1b359961f8a0bd28375))
* **invites:** refactor self-fill registration invites to application layer with code quality improvements ([#24](https://github.com/dccakes/SCV/issues/24)) ([f4e84d7](https://github.com/dccakes/SCV/commit/f4e84d75019cebc42c9dad0fbe887e368ed6c210))
* **members:** invite members ([#58](https://github.com/dccakes/SCV/issues/58)) ([6929692](https://github.com/dccakes/SCV/commit/692969203a593e47e18c56ad8690c7cc254ce1db))
* **migrate:** implement phase 4 of domain integration plan ([#6](https://github.com/dccakes/SCV/issues/6)) ([cccf98b](https://github.com/dccakes/SCV/commit/cccf98b96ab9ca7d272de5b4ca4356ff9f07df26))
* **repo:** add OpenTelemetry instrumentation and error logging ([#59](https://github.com/dccakes/SCV/issues/59)) ([3eec723](https://github.com/dccakes/SCV/commit/3eec7231b92c2ee1bd470b9b6e3e415ff6795a04))
* **repo:** add TypeScript type augmentations for Jest mocks ([#23](https://github.com/dccakes/SCV/issues/23)) ([979bd46](https://github.com/dccakes/SCV/commit/979bd46987431259da0f5e1bb2ea1614112e555e))
* **repo:** migrate environment variables to centralized env validation ([#21](https://github.com/dccakes/SCV/issues/21)) ([8b87ea5](https://github.com/dccakes/SCV/commit/8b87ea542007a5248d7e2c732dd66359b1dcc863))
* **repo:** redesign landing page with comprehensive outward-facing layout ([#25](https://github.com/dccakes/SCV/issues/25)) ([0e51111](https://github.com/dccakes/SCV/commit/0e51111b7c3d7a9587bdbb74da89ec49aedbc82f))
* **seed:** add Shrek and Fiona comprehensive demo fixture ([#29](https://github.com/dccakes/SCV/issues/29)) ([63d61ce](https://github.com/dccakes/SCV/commit/63d61cea516a6a4de1709f76a3c200e433cb113b))
* **setup:** update prisma runs ([#7](https://github.com/dccakes/SCV/issues/7)) ([f7b16e7](https://github.com/dccakes/SCV/commit/f7b16e772575943b88ae6f01090c0f2f97de4d68))
* **tests:** add comprehensive E2E test suite with Playwright ([#40](https://github.com/dccakes/SCV/issues/40)) ([ec42068](https://github.com/dccakes/SCV/commit/ec42068d93dbaa625edab342ab1eba290410f54a))
* **ui:** add self-invite link manager for guest self-registration ([#30](https://github.com/dccakes/SCV/issues/30)) ([705e74c](https://github.com/dccakes/SCV/commit/705e74c322243d358c7042bc2938244ffca9c7bf))
* **ui:** add shadcn components ([#9](https://github.com/dccakes/SCV/issues/9)) ([495a2f5](https://github.com/dccakes/SCV/commit/495a2f58f5a52d24f145f049303bf4f7f16fc164))
* **ui:** redesign landing dashboard ([#28](https://github.com/dccakes/SCV/issues/28)) ([fb29031](https://github.com/dccakes/SCV/commit/fb2903164c36856b81cd635959e4511eb3ec19d1))
* **ui:** refactor dashboard UI with modern design system and component library ([#17](https://github.com/dccakes/SCV/issues/17)) ([c49aa97](https://github.com/dccakes/SCV/commit/c49aa977170d55783199403c3f140dd01394ba4a))
* **ui:** update ui fixes ([#33](https://github.com/dccakes/SCV/issues/33)) ([5ed6611](https://github.com/dccakes/SCV/commit/5ed6611e9ff3344e34ac6a6db61de651023b7ea6))
* **vendors:** add file viewer drawer for PDFs and images ([#46](https://github.com/dccakes/SCV/issues/46)) ([b70e05b](https://github.com/dccakes/SCV/commit/b70e05b66bd859f34449e7b3bfa3fa34da69653d))
* **vendors:** add quote type field to vendor quotes (flat fee vs per guest) ([#43](https://github.com/dccakes/SCV/issues/43)) ([3ebf118](https://github.com/dccakes/SCV/commit/3ebf118639d97d9129635b94796e1d601d6a140e))
* **vendors:** add vendor management domain with service, repository, and UI ([#18](https://github.com/dccakes/SCV/issues/18)) ([916eabf](https://github.com/dccakes/SCV/commit/916eabf4f966b1a846e0c4f96d56be7cf0cb9d73))


### Bug Fixes

* **auth:** auth refactor to make wedding_id essentially the same as org_id ([#61](https://github.com/dccakes/SCV/issues/61)) ([574b7c6](https://github.com/dccakes/SCV/commit/574b7c630085dc70ffe1bdcb0bf9dbbfd0be33e4))
* **auth:** fix organization member settings loading ([#60](https://github.com/dccakes/SCV/issues/60)) ([f433279](https://github.com/dccakes/SCV/commit/f4332790a6e7dc09fef2bff71fcf6cfdf52e9ebb))
* **guests:** inline tag editing and age group selector in household members modal ([#49](https://github.com/dccakes/SCV/issues/49)) ([e4d4da9](https://github.com/dccakes/SCV/commit/e4d4da9a833b648d5853930aa67426db0f290688))
* React Server Components CVE vulnerabilities ([#14](https://github.com/dccakes/SCV/issues/14)) ([e41e7a1](https://github.com/dccakes/SCV/commit/e41e7a1bccfe372c4e634aeecdf2eece55cd335b))


### Code Refactoring

* **vendors:** vendor components and add quote file management ([#34](https://github.com/dccakes/SCV/issues/34)) ([e8c81d2](https://github.com/dccakes/SCV/commit/e8c81d25c49802a338f33e411e8d7ce7bb46e636))

## [0.2.0](https://github.com/dccakes/SCV/compare/oswp-v0.1.0...oswp-v0.2.0) (2025-11-25)


### Features

* add better auth ui ([647028f](https://github.com/dccakes/SCV/commit/647028f643f71598fd56f7f51529c6e4702b7c9b))
* **build:** cleanup build ([b7c0b00](https://github.com/dccakes/SCV/commit/b7c0b00618f5a71ed69b036873ecffef6604f4c9))
* **domain:** implement Phase 1 domain-driven architecture ([c25f39c](https://github.com/dccakes/SCV/commit/c25f39cd673ce91ed8596782928040975fd4e6c8))
* **domain:** implement Phase 2-3 domain-driven architecture migration ([0bf1b39](https://github.com/dccakes/SCV/commit/0bf1b39ed6b36bd911859bf07679cb86e77ba050))
* make Clerk and S3 optional for local development ([8449e2d](https://github.com/dccakes/SCV/commit/8449e2d9a692d6ec2abb03fbfaaea8e57ddd4d6c))


### Bug Fixes

* add question form submission throwing error - client always passing questionOptions which is rejected by zod when type is Text ([d4fdcdb](https://github.com/dccakes/SCV/commit/d4fdcdb60092b27155d27147b947845bb389bc87))
* cast Object.entries rsvp values to string type ([bc44e78](https://github.com/dccakes/SCV/commit/bc44e786642f0f287b39647cc87d7d86ff753af3))
* **ci:** skip env validation in test env ([35dba16](https://github.com/dccakes/SCV/commit/35dba16d34e7aece800d35260fb85f8817b0c451))
* **ci:** update unit tests to node 22 ([1901f3a](https://github.com/dccakes/SCV/commit/1901f3a77fbc2aa6fa2f66faaaec868812920758))
* complete Next.js 15 downgrade and resolve all breaking changes ([f8b34a9](https://github.com/dccakes/SCV/commit/f8b34a9ff77ad9e4adfa8ea10009c2ddfeafc052))
* couldnt exit on first step of rsvp form ([647370a](https://github.com/dccakes/SCV/commit/647370a5c5f2140486c4babddfa4ee31f7432d11))
* **domain:** fix lint errors and update test configuration ([661f1c9](https://github.com/dccakes/SCV/commit/661f1c93b5feaba390bc38515f76c57535888425))
* event date field was not in accepted format to be prefilled by HTML5 form ([d13af50](https://github.com/dccakes/SCV/commit/d13af50016b4db6fc233ff4a1f278af5695afab4))
* inconsistent behavior with next-url header returning null - replace with custom header contaning url pathname  added by afterAuth logic in middleware ([e9a8268](https://github.com/dccakes/SCV/commit/e9a8268b434859bb9c3db75b2c9433aa1f676ad0))
* **invitation:** remove inferrable type annotations ([ba4712d](https://github.com/dccakes/SCV/commit/ba4712dbb5123f4b8500894be09fa3d63f1d2430))
* issue with referer header as path when navigating from the rsvp form back to the wedding website home page ([c92ad56](https://github.com/dccakes/SCV/commit/c92ad56fdf9a8f675d6f3fc990a4af1a27fe45e3))
* missing key for conditional event badges on dashboard page ([b47ca93](https://github.com/dccakes/SCV/commit/b47ca93590b097ed3108d0a43c21c42a67eb8a41))
* npm install @types/pg to resolve typescript issue with postgres driver in db.ts ([e3d4889](https://github.com/dccakes/SCV/commit/e3d4889eb7a39c0dd6fd4a8c8f3520d1bdd6f4f9))
* question option input fields error when typing ([f33ed68](https://github.com/dccakes/SCV/commit/f33ed68e663e7777bd4194620639557c1ed96b5a))
* recentAnswer was not fetching latest records ([f4e4ea4](https://github.com/dccakes/SCV/commit/f4e4ea471a652e4dc77c1fc31d7db367d70edd31))
* resolve HouseholdSearch type issue in confirm-name component ([dd77213](https://github.com/dccakes/SCV/commit/dd77213f160b26444a30aae0826a7d8bf0310285))
* rsvp dropdowns in guest table had duplicate ids ([de1b75f](https://github.com/dccakes/SCV/commit/de1b75f21d57d3858fcd3c9b039c3d90074fc032))
* rsvp form progress not completing on last step ([3a2e0af](https://github.com/dccakes/SCV/commit/3a2e0afed13e98b59f4b9d760ec7d4addb0a39af))
* set checked state of event checkboxes from guest names form to use RSVP values ([8592b20](https://github.com/dccakes/SCV/commit/8592b206bca2124f6ec1225be314c5f572f6e7c1))
* SSR mismatch warning with table element and dashboard section toggle bug ([3558493](https://github.com/dccakes/SCV/commit/35584934aeeeea91380d5f7492bf796d282e7cc9))
* submitRsvpForm errors due to Answer and OptionResponse tables not having unique relational ids ([4a372f9](https://github.com/dccakes/SCV/commit/4a372f9f2a5cfd187289095969ea208d06638dfb))
* **tests:** resolve ESLint errors in Phase 2-3 domain tests ([b1ad546](https://github.com/dccakes/SCV/commit/b1ad54613359ca9fdb6430a016abc3ac015f63db))
* undefined page title on rsvp page for unauthenticated users, so use website dependency instead ([b7218c0](https://github.com/dccakes/SCV/commit/b7218c044a3be98e232943929e66d4422e3e374b))
* update Prisma schema for Prisma 7 compatibility ([b7d2b3a](https://github.com/dccakes/SCV/commit/b7d2b3a84bebfaa188f48844f14894da39e42bf5))
* using wrong question type in question creation client logic ([e043876](https://github.com/dccakes/SCV/commit/e043876b2b0df03014d83422e7900e53f3e0629a))
* wrap GuestList in Suspense boundary for useSearchParams ([e134dcf](https://github.com/dccakes/SCV/commit/e134dcf6c47fa4af81c15b8203db4d12dc86aa6b))


### Documentation

* add comprehensive local development setup guide ([32f30dc](https://github.com/dccakes/SCV/commit/32f30dc601df8977a96498f3b91cf0930869d536))
* document Next.js 16 Turbopack limitation ([c806b27](https://github.com/dccakes/SCV/commit/c806b279b3fc150d1f60585c4652cbfa95a9acad))
* update Jest manual mocks pattern in claude.md ([0b2dbb2](https://github.com/dccakes/SCV/commit/0b2dbb2d6f18170f75d4ce4c88cfdd9418ea64a5))


### Code Refactoring

* extract db calls from form components into custom action hooks and wrap form components in SidePaneWrapper component ([689fc4b](https://github.com/dccakes/SCV/commit/689fc4b3b628121fb0136ddb3c7732894dab4e86))
* **tests:** implement Jest manual mocks pattern ([c915839](https://github.com/dccakes/SCV/commit/c9158390f732a565558a3cdc055778af2599026d))
* **ts:** add restrictive typescript types ([1cf4671](https://github.com/dccakes/SCV/commit/1cf4671457fe91100e2634681bc618b4e306b306))
* **ts:** add restrictive typescript types ([788dbd8](https://github.com/dccakes/SCV/commit/788dbd81307121a8a8681ec3f6f77efa1ed4c073))
