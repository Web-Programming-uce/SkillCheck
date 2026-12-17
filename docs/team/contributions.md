# Contribution review · WP-153

Scope ends at `886c1819f68108c5bde1d165495867ac52d61659`. [Mailmap](../../.mailmap) combines historical aliases without rewriting Git. Counts exclude merges. Cinthya is retained as a separate author outside the proposed roster. Commit volume does not measure effort or review quality.

```sh
git shortlog -sne --no-merges 886c1819f68108c5bde1d165495867ac52d61659
git log --merges --oneline 886c1819f68108c5bde1d165495867ac52d61659 --grep='Merge pull request'
# Repeat with each file below
git log --use-mailmap --no-merges --diff-filter=A --format='%h %aN %s' 886c1819f68108c5bde1d165495867ac52d61659 -- tests/load/lib/dev-login.js
```

```text
41	José Cuadro
    36	Jostin Lemache
    27	Jordan Sanchez Velarde
    26	Darwin Toapanta
    20	Dennis Bermeo
     1	Cinthya
```

## Files to explain during the defense

Each link identifies the original addition. Later authors may also have changed the file.

| Contributor | Topic | File | Addition |
| --- | --- | --- | --- |
| Dennis Bermeo | Load testing and security evidence | [dev-login.js](../../tests/load/lib/dev-login.js) | `320e82b` |
| Dennis Bermeo | Load testing and security evidence | [dependency-review.md](../../docs/security/dependency-review.md) | `16b20c8` |
| Dennis Bermeo | Load testing and security evidence | [owasp-top10-matrix.md](../../docs/security/owasp-top10-matrix.md) | `16b20c8` |
| Jordan Sanchez Velarde | Attempt routing, live status and administration | [RecordingRoute.tsx](../../apps/web/src/features/attempts/RecordingRoute.tsx) | `e5351da` |
| Jordan Sanchez Velarde | Attempt routing, live status and administration | [attemptSocket.ts](../../apps/web/src/features/attempts/attemptSocket.ts) | `e5351da` |
| Jordan Sanchez Velarde | Attempt routing, live status and administration | [AdminChallengesPage.tsx](../../apps/web/src/features/admin/AdminChallengesPage.tsx) | `32dd22a` |
| Darwin Toapanta | Identity deployment and localization | [QA_RUNBOOK.md](../../infra/keycloak/QA_RUNBOOK.md) | `ea871a8` |
| Darwin Toapanta | Identity deployment and localization | [en.json](../../packages/shared/src/i18n/en.json) | `1f1ad26` |
| Darwin Toapanta | Identity deployment and localization | [es.json](../../packages/shared/src/i18n/es.json) | `1f1ad26` |
| Jostin Lemache | Gateway routing, timeout and client IP handling | [TrustedProxyKeyResolver.java](../../apps/api/gateway/src/main/java/ec/edu/uce/skillcheck/gateway/TrustedProxyKeyResolver.java) | `e3e4f8d` |
| Jostin Lemache | Gateway routing, timeout and client IP handling | [TrustedProxyKeyResolverTest.java](../../apps/api/gateway/src/test/java/ec/edu/uce/skillcheck/gateway/TrustedProxyKeyResolverTest.java) | `e3e4f8d` |
| Jostin Lemache | Gateway routing, timeout and client IP handling | [GatewayWebSocketTest.java](../../apps/api/gateway/src/test/java/ec/edu/uce/skillcheck/gateway/GatewayWebSocketTest.java) | `c50eaf3` |
| José Cuadro | Attempt API and response serialization | [AttemptController.java](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/attempt/adapter/in/web/AttemptController.java) | `a8110f1` |
| José Cuadro | Attempt API and response serialization | [AttemptCreatedResponse.java](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/attempt/adapter/in/web/AttemptCreatedResponse.java) | `a8110f1` |
| José Cuadro | Attempt API and response serialization | [AttemptResponse.java](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/attempt/adapter/in/web/AttemptResponse.java) | `a8110f1` |

## Pull requests and reviews

From an authenticated checkout with GitHub CLI, export the PR URL, author, merged SHA and individual review events. Match the SHA against the baseline history before counting a merged PR. Count reviews by reviewer and state. A merge alone does not establish approval. Snapshot taken 17 December 2026. Only merged PRs targeting develop whose merge SHA is an ancestor of `886c181` are included. Review counts refer to submitted events, including repeated reviews. A zero only means no matching review event was returned. Inline discussions and informal feedback are outside this measure.

```sh
gh api --paginate 'repos/{owner}/{repo}/pulls?base=develop&state=closed&per_page=100' --jq '.[] | select(.merged_at) | [.number,.user.login,.merge_commit_sha] | @tsv'
git merge-base --is-ancestor MERGE_SHA 886c181
gh api --paginate 'repos/{owner}/{repo}/pulls/NUMBER/reviews?per_page=100' --jq '.[] | [.user.login,.state,.submitted_at,.html_url] | @tsv'
```

Use each returned MERGE_SHA and NUMBER. Keep rows where the Git command exits zero.

| Contributor | Account | Merged PRs | Approvals given | Other reviews given |
| --- | --- | ---: | ---: | ---: |
| Dennis Bermeo | JokayP | 9 | 0 | 0 |
| Darwin Toapanta | ByDarwinT | 23 | 14 | 1 |
| José Cuadro | Jose5273 | 13 | 41 | 0 |
| Jordan Sanchez Velarde | Jordanjisv | 6 | 0 | 0 |
| Jostin Lemache | DavidJostin | 6 | 4 | 0 |

PRs #67–69 targeted the communication scaffold. Their changes entered develop through #66. Count only #66 in the direct-merge totals. The author totals include all four non-merge commits.

### Audit trail

[GitHub PR list](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pulls?q=is%3Apr+is%3Amerged+base%3Adevelop) · 57 merged PRs and 60 submitted review events.

| PR | Author | Merge | Review events |
| --- | --- | --- | --- |
| [#66](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/66) | Jordanjisv | `886c181` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/66) · 2026-12-17T02:09:02Z |
| [#65](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/65) | ByDarwinT | `41e2894` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/65) · 2026-12-16T05:48:33Z |
| [#64](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/64) | ByDarwinT | `2b02893` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/64) · 2026-12-16T05:47:11Z |
| [#63](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/63) | ByDarwinT | `25faaff` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/63) · 2026-12-16T05:02:50Z |
| [#62](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/62) | Jose5273 | `b964632` | [ByDarwinT APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/62) · 2026-12-16T04:07:45Z |
| [#61](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/61) | ByDarwinT | `a1751d5` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/61) · 2026-12-16T03:48:44Z |
| [#60](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/60) | Jose5273 | `07989db` | [ByDarwinT APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/60) · 2026-12-16T03:41:27Z |
| [#59](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/59) | JokayP | `f977c91` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/59) · 2026-12-16T05:07:28Z |
| [#58](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/58) | JokayP | `1f86fb5` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/58) · 2026-12-16T05:28:50Z |
| [#57](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/57) | JokayP | `a113fbc` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/57) · 2026-12-16T05:06:40Z |
| [#56](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/56) | JokayP | `200a7ba` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/56) · 2026-12-16T05:05:50Z |
| [#55](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/55) | Jose5273 | `2361aba` | [DavidJostin APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/55#pullrequestreview-6360652849) |
| [#54](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/54) | ByDarwinT | `b654a4f` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/54#pullrequestreview-6345107143) |
| [#53](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/53) | Jose5273 | `3fdd100` | [ByDarwinT APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/53#pullrequestreview-6345079051) |
| [#52](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/52) | Jose5273 | `b304921` | [ByDarwinT APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/52#pullrequestreview-6344711677) |
| [#51](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/51) | ByDarwinT | `5914215` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/51#pullrequestreview-6344264994) |
| [#50](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/50) | Jose5273 | `512e9ac` | [ByDarwinT APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/50#pullrequestreview-6344044502) |
| [#49](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/49) | Jose5273 | `c9a7aea` | [ByDarwinT APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/49#pullrequestreview-6340040313) |
| [#46](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/46) | ByDarwinT | `37e991a` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/46#pullrequestreview-6289452151) |
| [#45](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/45) | ByDarwinT | `716e888` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/45#pullrequestreview-6289174799) |
| [#43](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/43) | ByDarwinT | `0e7f034` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/43#pullrequestreview-6288230732) |
| [#42](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/42) | Jordanjisv | `c33e33a` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/42#pullrequestreview-6283884101) |
| [#41](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/41) | JokayP | `b33347f` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/41#pullrequestreview-6284929459) |
| [#40](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/40) | JokayP | `a943509` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/40#pullrequestreview-6284112345) |
| [#39](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/39) | JokayP | `fe3ea73` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/39#pullrequestreview-6284106146) |
| [#38](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/38) | JokayP | `7f4c891` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/38#pullrequestreview-6284249092) |
| [#37](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/37) | JokayP | `9ba9be6` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/37#pullrequestreview-6283985583) |
| [#36](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/36) | Jordanjisv | `2c9a9df` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/36#pullrequestreview-6283915253) |
| [#35](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/35) | Jordanjisv | `a1629fb` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/35#pullrequestreview-6283904757) |
| [#34](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/34) | Jordanjisv | `0bab301` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/34#pullrequestreview-6283894177) |
| [#32](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/32) | Jordanjisv | `1861d2f` | [ByDarwinT APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/32#pullrequestreview-6275089493) |
| [#31](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/31) | DavidJostin | `f89ebdc` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/31#pullrequestreview-6272864143) |
| [#30](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/30) | DavidJostin | `d6a3d5a` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/30#pullrequestreview-6272660391) |
| [#29](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/29) | DavidJostin | `2a116bb` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/29#pullrequestreview-6269011645) |
| [#28](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/28) | DavidJostin | `5993421` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/28#pullrequestreview-6267733567) |
| [#27](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/27) | DavidJostin | `913eb9d` | [ByDarwinT APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/27#pullrequestreview-6266897616) |
| [#26](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/26) | ByDarwinT | `b4c60ed` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/26#pullrequestreview-6264756661) |
| [#25](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/25) | ByDarwinT | `c9bdd04` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/25#pullrequestreview-6259727267) |
| [#24](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/24) | ByDarwinT | `26edd55` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/24#pullrequestreview-6254672744) |
| [#23](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/23) | Jose5273 | `14c78b8` | [ByDarwinT APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/23#pullrequestreview-6254642558) |
| [#22](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/22) | Jose5273 | `038e7d7` | [ByDarwinT APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/22#pullrequestreview-6254652681) |
| [#21](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/21) | Jose5273 | `b5a0b74` | [DavidJostin APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/21#pullrequestreview-6260606228) |
| [#20](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/20) | ByDarwinT | `91cbbb3` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/20#pullrequestreview-6254306560) |
| [#19](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/19) | Jose5273 | `0e2c822` | [ByDarwinT APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/19#pullrequestreview-6254649374) |
| [#18](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/18) | Jose5273 | `c3ae529` | [ByDarwinT APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/18#pullrequestreview-6254640136) |
| [#17](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/17) | ByDarwinT | `429e99e` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/17#pullrequestreview-6254067781) |
| [#13](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/13) | ByDarwinT | `00d2f2c` | [DavidJostin APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/13#pullrequestreview-6176760271), [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/13#pullrequestreview-6176946450) |
| [#12](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/12) | Jose5273 | `b9e4fd0` | [ByDarwinT APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/12#pullrequestreview-6177249484) |
| [#10](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/10) | ByDarwinT | `c9dbfc9` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/10#pullrequestreview-6163818475) |
| [#9](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/9) | ByDarwinT | `481bb52` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/9#pullrequestreview-6163657576) |
| [#8](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/8) | ByDarwinT | `7732e84` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/8#pullrequestreview-6163661201) |
| [#7](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/7) | ByDarwinT | `86a028c` | [DavidJostin APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/7#pullrequestreview-6163495148) |
| [#6](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/6) | DavidJostin | `6dc3e54` | [ByDarwinT COMMENTED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/6#pullrequestreview-6162838321), [ByDarwinT APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/6#pullrequestreview-6162888524) |
| [#5](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/5) | ByDarwinT | `75732ec` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/5#pullrequestreview-6162953205) |
| [#3](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/3) | ByDarwinT | `0dcebfc` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/3#pullrequestreview-6162313312) |
| [#2](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/2) | ByDarwinT | `aec20f1` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/2#pullrequestreview-6162006919) |
| [#1](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/1) | ByDarwinT | `8571ca9` | [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/1#pullrequestreview-6081317530), [Jose5273 APPROVED](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/1#pullrequestreview-6081321334) |
