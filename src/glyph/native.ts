import { requestFrameAt } from "./animate.js";
import { GlyphRaster } from "./raster.js";
import type { GlyphFontSet } from "./font.js";
import type { ListSlot, Rect, TextSlot, TextStyle } from "./types.js";

/**
 * Text the glasses draw themselves.
 *
 * Everything else in Glyph is pixels: the app draws, the pixels are cut into
 * tiles, the tiles cross the link. That is the only way to get a picture onto
 * the display, and for a picture it is the right way. For words it is an
 * expensive one. A line of body text is about 900 bytes of tile, and at 7 KB a
 * second that is an eighth of a second of link on top of the 150 ms every
 * image update costs — to say something the glasses could have been told in
 * thirty bytes.
 *
 * The G2 has its own font and will draw text itself, in a *text container*:
 * you send the characters, it does the rest, and an update takes about 60 ms.
 * A screen may have seven of them. Their text comes with the page when the
 * page is built, so the words of a new screen cost nothing extra to arrive,
 * and they sit in front of the image containers with a see-through
 * background, so a label can lie over a picture.
 *
 * What you give up is everything about how it looks. One font, one size —
 * capitals 16 px tall on a 27 px line — one weight, left-aligned, five levels
 * of brightness. No measuring it with `g.measure`, no fading it, no moving it
 * without rebuilding the page.
 *
 * So the rule of thumb is: draw what has to look a particular way, and say
 * what only has to be read. A screen declares its text containers as `text`
 * slots and fills them from `render` with `say()`:
 *
 *   const screen: Screen = {
 *     name: "Timer",
 *     text: [textSlot("state", 200, 60, 180)],
 *     render({ g, say }) {
 *       say("state", paused ? "Paused" : "Focusing");
 *       g.text(clock, 288, 150, type.numeralXl, 15, "center", "middle");
 *     }
 *   };
 *
 * And the font can draw more than words. It has block characters in eight
 * heights and eight widths, lines and corners, filled and hollow shapes — Even
 * lists them in its design guidelines for exactly this — so a bar, a row of
 * levels, a list cursor or a row of dots can be text too (`nativeBar`,
 * `nativeSpark`, `nativeDots`), and move at 60 ms a step instead of 200.
 *
 * This module is the part of all that which can be known without the glasses:
 * which characters the font has and how wide each is, so text can be fitted
 * and wrapped the way the glasses will wrap it, and a stand-in drawing of it
 * for the preview. The numbers were read off the official Even Hub simulator
 * (0.9.5), which draws with the firmware's font: some 4,200 characters were
 * tried and 1,550 found. The letterforms in the preview are a stand-in with
 * the same measurements — Inter, thinned and narrowed — not the font itself.
 */

/** The firmware font's vertical measurements, in pixels from the top of a line. */
export const NATIVE_TEXT = {
  /** From one line to the next. */
  lineHeight: 27,
  /** Capitals run from here… */
  capTop: 6,
  /** …for this many rows. */
  capHeight: 16,
  /** Where letters sit. Descenders go five rows below. */
  baseline: 22,
  /** The gray level each brightness, 0 to 4, is drawn at. */
  levels: [2, 4, 5, 7, 15],
  /** The most a text container may hold when it is updated; a page may carry 1000 per container. */
  maxLength: 2000
} as const;

/** What a character the stand-in has no drawing of is set in: the host's own sans-serif. */
const HOST_STYLE: TextStyle = { font: "Arial, Helvetica, sans-serif", size: 18, weight: 300 };

/** The style Glyph's stand-in for the firmware font is drawn with, when its atlas is loaded. */
export const NATIVE_STYLE: TextStyle = { font: "G2 Native", size: 20, weight: 400, leading: NATIVE_TEXT.lineHeight };

/** Advance width in pixels when nothing is kerned, and the characters that have it. */
const ADVANCES: ReadonlyArray<readonly [number, string]> = [
  [4, "!':`ijl|Ι"],
  [5, ",.;¡¦·ÌÍìíĮįİıĺļȷ;·ІіїỉỊị‘’‚′"],
  [6, "\"It¹ľłţťŧțίιј₁"],
  [7, " ()/1[\\]r­°ÎÏîïĨĩĪīŀŕŗřǐΪϊЇỈ"],
  [8, "*Jfzª²³ºĳƒΐ“”″‹›⁄⁰⁴⁵⁶⁷⁸⁹₀₂₃₄₅₆₇₈₉ℓ"],
  [9, "L_ks{}ķĹĻĽĿŁźżžΊτгѓґ„•√"],
  [10, "+-<=>EFT^acvxy±ÈÉÊË×çèéêëòóôõö÷ćċčĒēĖėĘęĚěōőśşšŢŤŦơǒșȚΓΕΤέγδεζκνξοςόЃЈГкќџẸẹẺẻẼẽẾếỀềỂểỄễỆệọỏốồổỗộớờởỡợ…∏−∫≠､"],
  [11,
    "47Cbdeghnopqu¤§ÇßàáâãäåñøùúûüýþÿāăąĆĊČđğġģĲńņňŋŚŞŠũūůűųŷǎǔǖǘǚǜȘΞΣάήΰαβημπρσυφχϋύϏезопстухэяёєѕўҐạảấầẩẫậắ" +
    "ằẳẵặụủỳỵỷỹ∑≤≥"],
  [12,
    "0235689?ABDGHKNOPQRSUVY¢¥«¬»¿ÐÑÒÓÔÕÖÙÚÛÜÞðĎďĐĞĠĢħĶŃŅŇŊŌŐŔŖŘŨŪŮŰŲŹŻŽƠưΒΖΗΚΝΠΡθλϗЁЅЕЗТЧабвдийлнрцчьђћỌỎỐỒỔ" +
    "ỖỘỚỜỞỠỢỤỦứừửữự†‡∂≈◊"],
  [13, "#$Z£®ÀÁÂÃÄÅØÝĀĂĄŶŸƯΆΈΑΔΘΛΟΥΧΫψωώЄЌЎАБВКНПРСУХЦЬЭЯжфъẞẠẢẤẦẨẪẬẮẰẲẴẶỨỪỬỮỰỲỴỶỸ₿↖↗↘↙"],
  [14, "%XwĦΦΨЏИЙЛОмшыю™↑↓↕"],
  [15, "&¶¼½æœŵΉΌΏΩДщẁẃẅ–—€⅛⅞"],
  [16, "MWm~¾ŴΎΜЂЋМФШЪЫẀẂẄ⅜⅝"],
  [17, "@ŒЖЩЮ‰←→∞"],
  [18, "©Æљњ₩"],
  [19, "№↔"],
  [20,
    "Њ‐―‖‥‵※℃℅℉℡ΩÅⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩⅪⅫⅰⅱⅲⅳⅴⅵⅶⅷⅸⅹ⇒⇔∀∃∇∈∋∝∟∠∣∥∧∨∩∪∬∮∴∵∶∷∽≌≒≡≦≧≪≫≮≯⊂⊃⊆⊇⊙⊥⊿⌒①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑴⑵⑶⑷⑸⑹⑺⑻⑼⑽⑾⑿⒀⒁" +
    "⒂⒃⒄⒅⒆⒇⒈⒉⒊⒋⒌⒍⒎⒏⒐⒑⒒⒓⒔⒕⒖⒗⒘⒙⒚⒛⒜⒝⒞⒟⒠⒡⒢⒣⒤⒥⒦⒧⒨⒩⒪⒫⒬⒭⒮⒯⒰⒱⒲⒳⒴⒵ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ─━│┃┌┍┎┏┐┑┒┓└┕┖┗┘┙┚┛├┝┞┟┠┡" +
    "┢┣┤┥┦┧┨┩┪┫┬┭┮┯┰┱┲┳┴┵┶┷┸┹┺┻┼┽┾┿╀╁╂╃╄╅╆╇╈╉╊╋═╞╡╪╭╮╯╰╱╲╳▁▂▃▄▅▆▇█▉▊▋▌▍▎▏▒▔▕■□▣▤▥▦▧▨▩▲△▶▷▼▽◀◁◆◇◈○◌◎●◐◑◢◣◤◥◯★☆" +
    "☉☎☏☜☞♀♁♂♠♡♣♤♥♧♨♩♪♬♭♯✅、。〃々〆〇〈〉《》「」『』【】〒〓〔〕〖〗〜〝〞〡〢〣〤〥〦〧〨〩ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱ" +
    "ひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわゐゑをんゔ゛゜ゝゞァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメ" +
    "モャヤュユョヨラリルレロヮワヰヱヲンヴヵヶヷヸヹヺ・ーヽヾ！＂＃＄％＆＇（）＊＋，－．／０１２３４５６７８９：；＜＝＞？＠ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ［＼］＾＿｀ａｂｃｄｅｆｇｈｉｊｋ" +
    "ｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ｛｜｝～￠￡￢￣￥￦"],
  [21, "Љ"],
  [24, "☺✨❤"],
  // The ideographic space: a blank exactly as wide as a block character.
  [20, "\u3000"]
];

/**
 * Kerning: how many pixels a pair sits closer together (or further apart) than
 * its first character's advance alone would put it. Each string is pairs run
 * together, two characters at a time.
 */
const KERNING: ReadonlyArray<readonly [number, string]> = [
  [-2,
    "   \\( (<(?/ /&///4/@/A/J/c/d/e/g/o/q@Y@\\A\\F I K K<K?L\"L'L*L+L-L<L=L?L\\L^L{L~P4PJTJX X<X?Y#Y&Y@YcYdYeYoYqZ Z<Z?[ [<[?\\\\bY" +
    "b\\eYe\\fJg\\h\\mYm\\n\\oYo\\pYp\\q\\r { {<{?"],
  [-1,
    " ! \" $ % & ' ) * + , - . 1 2 7 : ; < = > ? @ I J S T V X Y Z ] ^ _ ` c d e f g i m n o q r s u v w { } ~! !?!\\\" \")\"2\"?\"J" +
    "\"X\"Z\"]\"}# #T#\\$ $$$&$)$2$@$\\$]$}% %)%2%?%J%X%Z%\\%]%}& &T&\\' ')'2'?'J'X'Z']'}(\"(%(&('((()(*(+(-(0(2(3(4(5(6(8(9(=(>(@(C(G" +
    "(I(J(O(Q(S(U(W(X(Z(\\(](^(c(d(e(f(g(m(n(o(p(q(r(s(t(u(v(w(y({(}(~) )))2);)I)T)X)Z)\\)])}* *)*2*?*J*X*Z*\\*]*}+ +)+2+?+J+X+Z" +
    "+\\+]+}, ,?,\\- -)-2-?-J-X-Z-\\-]-}. .?.\\/!/#/%/(/)/*/+/,/-/./0/2/3/5/6/8/9/:/;/</=/>/?/C/G/I/O/Q/S/U/W/X/Z/\\/]/^/_/a/f/i/m" +
    "/n/p/r/s/t/u/v/w/x/y/z/{/}/~0 0)020;0I0T0X0Z0\\0]0}2 2\"2%2&2'2)2*2+2-222<2=2>2?2@2I2J2S2T2X2Z2\\2]2^2c2d2e2g2o2q2{2}2~3 3)" +
    "323;3I3T3X3Z3\\3]3}4 4W4\\5 5)525X5Z5\\5]5}6 6)626;6I6T6X6Z6\\6]6}7 7&7/747@7A7J7c7d7e7g7o7q8 8)828;8I8T8X8Z8\\8]8}9 9)929;9I" +
    "9T9X9Z9\\9]9}: :\\; ;?;\\< <)<2<?<J<X<Z<\\<]<}= =)=2=?=J=X=Z=\\=]=}> >)>2>?>J>X>Z>\\>]>}? ?!?\"?%?'?)?*?+?,?-?.?/?2?4?;?=?>?A?J" +
    "?T?X?Z?\\?]?^?_?g?}?~@ @)@1@2@7@?@I@S@T@V@W@X@Z@]@_@g@}A1A7A?ATAVAWAYB B)B2BIBSBTBXBZB\\B]B}D D)D2D;DIDTDXDZD\\D]D}E F%F&F*" +
    "F+F,F-F.F/F4F:F;F<F=F>F@FAFJF^F_FaFcFdFeFgFmFnFoFqFrFuF{F~G G)G2G?GIGTGWGXGZG\\G]G}I&I(I)I0I2I3I6I8I9I@ICIGIIIOIQISIXIZI\\" +
    "I]IcIdIeIfIgIoIqI}J J)J2JXJZJ\\J]J}K\"K%K&K'K(K)K*K+K-K0K2K3K4K5K6K8K9K=K>K@KCKGKIKJKOKQKSKUKWKXKYKZK\\K]K^KcKdKeKfKgKmKnKo" +
    "KpKqKrKsKtKuKvKwKyK{K}K~L L%L(L0L1L3L6L7L8L9LCLGLOLQLSLTLVLWLYLfLuLvLwLyO O)O2O;OIOTOXOZO\\O]O}P P!P\"P#P%P&P'P(P)P*P+P,P-" +
    "P.P/P0P2P3P6P8P9P:P;P<P=P>P?P@PAPCPGPIPOPQPSPTPXPZP\\P]P_PaPcPdPePgPiPmPnPoPpPqPrPuP{P}P~Q Q)Q2Q;QIQTQXQZQ\\Q]Q}R R\"R%R&R'" +
    "R)R*R+R-R2R<R=R>R?R@RIRJRSRTRXRZR\\R]R^RcRdReRgRoRqR{R}R~S S&S)S2S@SISSSTSWSXSZS\\S]ScSdSeSoSqS}T T#T&T(T/T0T2T3T4T6T8T9T?" +
    "T@TATCTGTOTQTSTaTcTdTeTgTmTnToTpTqTrTsTuTvTwTxTyTzU U)U2UXUZU\\U]U}V V&V/V4V@VAVJVcVdVeVgVoVqW W&W)W/W2W4W@WAWJWSWXWZW\\W]" +
    "WcWdWeWgWoWpWqW}X\"X%X&X'X(X)X*X+X-X0X2X3X4X5X6X8X9X=X>X@XCXGXIXJXOXQXSXUXWXXXZX\\X]X^XcXdXeXfXgXmXnXoXpXqXrXsXtXuXvXwXyX{" +
    "X}X~Y Y/Y4Y<YAYJYaYgYmYnYpYrYsYuZ\"Z%Z&Z'Z(Z)Z*Z+Z-Z0Z2Z3Z4Z5Z6Z8Z9Z=Z>Z@ZCZGZIZJZOZQZSZUZWZXZZZ\\Z]Z^ZcZdZeZfZgZmZnZoZpZq" +
    "ZrZsZtZuZvZwZyZ{Z}Z~[\"[%[&['[([)[*[+[-[0[2[3[4[5[6[8[9[=[>[@[C[G[I[J[O[Q[S[U[W[X[Z[\\[][^[c[d[e[f[g[m[n[o[p[q[r[s[t[u[v[w" +
    "[y[{[}[~\\1\\7\\?\\T\\V\\W\\Y^ ^)^2^?^J^X^Z^\\^]^}_ _?_\\` a a1a3a?aSaTaYa\\b b)b1b2b7b?bIbSbTbVbWbXbZb]b_bcbdbebgbobqb}cYc\\e e&e)" +
    "e1e2e7e?e@eIeSeTeVeWeXeZe]ecedeeegeoeqe}f f&f,f.f/f4f:f;f?f@fAf_fafcfdfefffgfmfnfofpfqfrfsfug g)g1g2g7g?gIgTgVgXgZg]g}h " +
    "h)h1h2h7h?hShThVhXhYhZh]hchdhehohqh}i i\\j j\\k kTk\\m m)m1m2m7m?mSmTmVmXmZm]mcmdmemomqm}n n)n1n2n7n?nSnTnVnXnYnZn]ncndneno" +
    "nqn}o o)o1o2o7o?oIoSoToVoWoXoZo]o_ocodoeogoooqo}p p)p1p2p7p?pIpSpTpVpWpXpZp]p_pcpdpepgpopqp}q q1q7q?qIqTqVr)r,r.r/r2r4r;" +
    "r@rArIrJrTrXrYrZr\\r]r_rcrdrergrorqr}s1sTsYs\\t t\\u uTuYu\\v)vJvTvXvZv\\v]v}w)wJwTwXwZw\\w]w}x xTx\\y)yJyTyXyZy\\y]y}z zTz\\{\"{%" +
    "{&{'{({){*{+{-{0{2{3{4{5{6{8{9{={>{@{C{G{I{J{O{Q{S{U{W{X{Z{\\{]{^{c{d{e{f{g{m{n{o{p{q{r{s{t{u{v{w{y{{{}{~} })}2}?}J}X}Z}\\" +
    "}]}}~ ~)~2~?~J~X~Z~\\~]~}"],
  [1,
    " j!#!/!4!A!J!a!j!s!x!z\"4\"7\"V\"a\"f\"t#!###$#,#.#/#4#:#;#A#_#`#a#f#i#j#s#t#v#w#x#y#z$A$J$T$V$Y$a$f$s$t$v$w$x$y$z%4%a%f%t&!&#" +
    "&$&,&.&/&4&:&;&A&_&`&a&f&i&j&s&v&w&x&y&z'4'7'V'a'f't*4*a*f*t+4+a+f+t,#,/,4,A,J,a,j,s,x,z-4-a-f-t.#./.4.A.J.a.j.s.x.z4!4#" +
    "4$4,4.4/444:4;4?4A4J4_4`4a4i4j4s4t4u4v4w4x4y4z7\"7$7'71777T7V7Y7`7j:#:/:4:A:J:a:j:s:x:z;#;/;4;A;J;a;j;s;x;z<4<a<f<t=4=a=f" +
    "=t>4>a>f>t?j?s?t?yA!A#A$A,A.A/A:A;AAAJA_A`AaAjAsAxAzC!C#C$C,C.C/C1C4C7C:C;CACJCVCYC_C`CaCfCjCsCtCvCwCxCyCzE!E#E$E,E.E/E7" +
    "EAETEVEYE_E`EiEjEsExEzF$F1F7FTFVFYF`L!L#L$L,L.L/L:L;LAL_L`LjLxLzSjT$T7TVTYT`TjV\"V$V'V1V7VTVVVYV`VjY$Y7YTYVYYY`\\!\\#\\$\\,\\." +
    "\\/\\:\\;\\A\\J\\_\\`\\a\\j\\s\\x\\z^4^a^f^t_#_/_4_A_J_a_j_s_x_z`#`/`1`4`7`A`J`T`V`Y`a`f`s`t`v`w`x`y`za!a#a$a,a.a/a4a:a;aAa_a`aaasax" +
    "azc!c\"c#c$c%c'c*c+c,c-c.c/c4c5c:c;c<c=c>cAcJcUc^c_c`cacjcsctcvcwcxcyczc{c~f$f7fTfVfYf`hji#i4iiijisixizj#j4jijjjsjxjzk!k#" +
    "k$k,k.k/k4k:k;kAk_k`kakfkikjksktkvkwkxkzmjnjr#r$r`rxrzs!s#s$s,s.s/s4s:s;sAsJs_s`sasisjssstsvswsxsyszt!t#t$t,t.t/t4t;tAtJ" +
    "t_t`tftjtstvtwtxtytzu!u#u$u,u.u/u4u:u;uAu_u`uaujusuxuzv$v1v`vfvsvtvvvwvxvyvzw$w1w`wfwswtwvwwwxwywzx!x#x$x,x.x/x4x:x;xAxJ" +
    "x_x`xaxfxixjxsxtxvxwxxxyxzy$y1y`yfysytyvywyxyyyzz!z#z$z,z.z/z4z:z;zAz_z`zazfzizjzsztzvzwzxzyzz}4}a}f}t~4~a~f~t"],
  [2,
    "gjqj"],
  [3,
    "$j`j"]
];

/**
 * Characters outside ASCII are not in the pair table above. What was measured
 * for each of them instead is how it sits in four kinds of company — next to
 * a space, a lowercase letter, a capital, a digit — as pixels closer (−) or
 * further apart (+) than the two advances alone would put them. The figure is
 * for both sides of the character together; it is applied when the character
 * comes first, which is right for a line as a whole and within a pixel or two
 * for where a symbol sits in it.
 */
const COMPANY: ReadonlyArray<readonly [readonly [number, number, number, number], string]> = [
  [[-2, 1, 1, 0], "¥©®°±²³¼½¾¿×÷Ω…‰′″№™←↑→↓↔↕≈≠≤≥─━│┌┐└┘├┤┬┴┼═╭╮╯╰▁▂▃▄▅▆▇█▉▊▋▌▍▎▏▒■□▲△▶▷▼▽◀◁◆◇○●◐◑◯★☆☎♠♣♥♪"],
  [[-2, 0, -1, 0], "«·»–—‘’“”•"],
  [[-1, -1, -1, 0], "ÒÖÙÜß"],
  [[-1, 0, 0, 1], "èéòóö"],
  [[-2, 2, 2, 0], "£π↙∑"],
  [[-1, 2, 2, 1], "§↗↘∞"],
  [[-2, 0, 0, -1], "Ìàáä"],
  [[-2, 0, 0, 0], "ùúü"],
  [[-1, 0, 0, -1], "ÀÄ"],
  [[-1, -1, 0, 0], "ÈÉ"],
  [[-1, 2, 2, 0], "€↖"],
  [[-3, -2, -2, -1], "¡"],
  [[-2, 2, 2, -1], "¶"],
  [[-1, 0, 0, 0], "ç"],
  [[-3, -2, -2, 0], "ì"],
  [[-2, -2, -2, 0], "í"],
  [[-2, -1, -1, 0], "ñ"],
  [[1, 5, 5, 2], "√"]
];

const advances = new Map<string, number>();
for (const [width, chars] of ADVANCES) for (const ch of chars) advances.set(ch, width);
const kerning = new Map<string, number>();
for (const [delta, pairs] of KERNING) {
  const chars = [...pairs];
  for (let i = 0; i + 1 < chars.length; i += 2) kerning.set(chars[i] + chars[i + 1], delta);
}

const company = new Map<string, readonly [number, number, number, number]>();
for (const [sums, chars] of COMPANY) for (const ch of chars) company.set(ch, sums);

/** Which of the four kinds of company a character is, or -1. */
function kindOf(ch: string): number {
  if (ch === " ") return 0;
  if (ch >= "a" && ch <= "z") return 1;
  if (ch >= "A" && ch <= "Z") return 2;
  if (ch >= "0" && ch <= "9") return 3;
  return -1;
}

/** What a character the font does not have takes up. It is not drawn. */
const MISSING_ADVANCE = 4;
/** Where the glasses will break a line, as LVGL does by default. */
const BREAK_AFTER = " ,.;:-_";

/**
 * Every character the firmware font was seen to draw, outside Chinese and
 * Korean: about 1,300 of them. ASCII, the Latin of Western and Central Europe,
 * Greek, Cyrillic, Vietnamese, kana, punctuation, arrows, box and block
 * characters, shapes, circled numbers. Not in it, among others: Hebrew,
 * Arabic, Thai, emoji, and most of the dingbats — no ✓, no ✗.
 */
export const NATIVE_CHARSET: string = ADVANCES.map(([, chars]) => chars).join("");

/**
 * Scripts too large to list. One character in sixty-four was tried: about four
 * in five of the Chinese ideographs were there and about half of the Korean
 * syllables — the common ones, by the look of it. Glyph takes any of them to
 * be present, at the one width they were all seen to have.
 */
const ASSUMED: ReadonlyArray<readonly [number, number, number]> = [
  [0x4e00, 0x9fff, 20],
  [0xac00, 0xd7a3, 18]
];

function assumedAdvance(ch: string): number | undefined {
  const code = ch.codePointAt(0) ?? 0;
  if (code < 0x4e00) return undefined;
  for (const [from, to, width] of ASSUMED) if (code >= from && code <= to) return width;
  return undefined;
}

/** Will the glasses draw this character? One they do not have is silently dropped. */
export function nativeSupports(ch: string): boolean {
  return advances.has(ch) || assumedAdvance(ch) !== undefined;
}

/** The characters in `text` the glasses would drop. Empty is what you want. */
export function nativeMissing(text: string): string {
  let missing = "";
  for (const ch of text) if (ch !== "\n" && !nativeSupports(ch) && !missing.includes(ch)) missing += ch;
  return missing;
}

/**
 * How far one character moves the pen, given the one that follows it. The
 * firmware font is kerned: "To" is a pixel tighter than "T" and "o", and a
 * space before a lowercase letter is narrower than a space before a capital.
 */
export function nativeAdvance(ch: string, next = ""): number {
  const base = advances.get(ch) ?? assumedAdvance(ch) ?? MISSING_ADVANCE;
  if (next === "") return base;
  const pair = kerning.get(ch + next);
  if (pair !== undefined) return base + pair;
  const kind = kindOf(next);
  return base + (kind < 0 ? 0 : company.get(ch)?.[kind] ?? 0);
}

/** Width in pixels of one line of text in the firmware font. */
export function nativeWidth(text: string): number {
  const chars = [...text];
  let width = 0;
  for (let i = 0; i < chars.length; i++) width += nativeAdvance(chars[i], chars[i + 1]);
  return width;
}

/**
 * Break text into lines the way a text container `width` pixels wide will:
 * after a space or a piece of punctuation where there is one, in the middle of
 * a word where there is not. `\n` always breaks.
 *
 * A line that broke after punctuation keeps the space that followed it, at the
 * start of the next line — the glasses do that, so this does.
 */
export function nativeWrap(text: string, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const chars = [...paragraph];
    let start = 0;
    if (chars.length === 0) lines.push("");
    while (start < chars.length) {
      let used = 0;
      let end = start;
      let breakAt = -1;
      while (end < chars.length) {
        const step = nativeAdvance(chars[end], chars[end + 1]);
        if (used + step > width && end > start) break;
        used += step;
        end++;
        if (BREAK_AFTER.includes(chars[end - 1])) breakAt = end;
      }
      if (end < chars.length && breakAt > start) end = breakAt;
      lines.push(chars.slice(start, end).join("").replace(/ +$/, ""));
      start = end;
    }
  }
  return lines;
}

/**
 * Pad a line with spaces so that it sits centred or to the right in a
 * container `width` pixels wide. The firmware only sets text from the left,
 * but a space is seven pixels, which is alignment to within a few.
 */
export function nativeAlign(text: string, width: number, align: "left" | "center" | "right"): string {
  if (align === "left" || text === "") return text;
  const spare = width - nativeWidth(text);
  const target = align === "center" ? spare / 2 : spare;
  let padded = text;
  while (nativeWidth(" " + padded) - nativeWidth(text) <= target) padded = " " + padded;
  return padded;
}

/** How far a slot's box and padding push its text in from each edge. */
export function slotInset(slot: Pick<TextSlot, "border" | "padding">): number {
  return (slot.border ?? 0) + (slot.padding ?? 0);
}

/** The part of a slot its text is set in: the rectangle less its box and padding. */
export function slotInner(slot: TextSlot): Rect {
  const inset = slotInset(slot);
  return { x: slot.x + inset, y: slot.y + inset, width: slot.width - 2 * inset, height: slot.height - 2 * inset };
}

/**
 * A text slot `lines` lines tall, at `x`, `y`, `width` pixels wide — all three
 * of the outside of the slot, box included. Text starts at the top-left of the
 * inside: capitals occupy rows 6 to 21 of each 27-row line.
 *
 *   textSlot("title", 24, 12, 300)                                  one line
 *   textSlot("body", 24, 60, 300, 4)                                four
 *   textSlot("card", 24, 60, 300, 2, { border: 1, radius: 8, padding: 8 })
 */
export function textSlot(
  name: string, x: number, y: number, width: number, lines = 1,
  options: Pick<TextSlot, "align" | "border" | "borderColor" | "radius" | "padding" | "scroll"> = {}
): TextSlot {
  const inset = slotInset(options);
  return { name, x, y, width, height: Math.max(1, lines) * NATIVE_TEXT.lineHeight + 2 * inset, ...options };
}

// ── what the glasses move themselves ─────────────────────────────────────────

/**
 * How the glasses draw a list and scroll a text, as the official Even Hub
 * simulator (0.9.5) does it. Measured from its screenshots; see
 * docs/NATIVE-TEXT.md.
 */
export const NATIVE_LIST = {
  /** From one row to the next. */
  row: 40,
  /** Where a row's words start: this far in, on a line this far down. */
  textInset: 12,
  textTop: 7,
  /** What a box fitted to its words (`itemWidth: 0`) adds to their width. */
  fitted: 26,
  /** The corner radius of the box round the row in focus; it is one pixel wide, at full brightness. */
  radius: 6,
  /** Text brightness, 0 to 4: the row in focus, and the others. */
  focus: 4,
  rest: 0
} as const;

/** The mark the glasses draw down the right of a text that is longer than its container. */
export const NATIVE_SCROLL = {
  /** A swipe moves the text one line. */
  step: NATIVE_TEXT.lineHeight,
  /** The mark: this far in from the container's right edge, this wide, this far from its top and bottom, at this gray level. */
  inset: 10,
  width: 4,
  margin: 6,
  level: 3
} as const;

/**
 * A list `rows` rows tall, at `x`, `y`, `width` pixels wide — the outside of
 * it, box included.
 *
 *   listSlot("apps", 24, 44, 300, 5, ["Weather", "Focus", "Music", "Route", "Activity", "Messages"])
 *
 * It may hold more rows than it shows: the glasses scroll it, keeping the row
 * in focus near the middle.
 */
export function listSlot(
  name: string, x: number, y: number, width: number, rows: number, items: readonly string[],
  options: Pick<ListSlot, "itemWidth" | "focusBox" | "border" | "borderColor" | "radius" | "padding"> = {}
): ListSlot {
  const inset = slotInset(options);
  return { name, x, y, width, height: Math.max(1, rows) * NATIVE_LIST.row + 2 * inset, items: [...items], ...options };
}

/**
 * How far a text slot saying `text` can be scrolled, in pixels: nothing if it
 * all fits. The glasses move it a line (27 px) a swipe, and stop here.
 */
export function nativeScrollRange(text: string, slot: TextSlot): number {
  const lines = nativeWrap(text, slotInner(slot).width).length;
  const content = lines * NATIVE_TEXT.lineHeight + 2 * (slot.padding ?? 0);
  return Math.max(0, content - (slot.height - 2 * (slot.border ?? 0)));
}

/**
 * How far the glasses scroll a list when its focus moves to row `focus`, from
 * having been scrolled `from` pixels. They keep the row before the one in
 * focus and the row after it in view, move by whole rows, and move no more
 * than that takes — so where a list stands depends on how the focus got
 * there, as well as on where it is.
 */
export function nativeListScroll(list: ListSlot, focus: number, from = 0): number {
  const row = NATIVE_LIST.row;
  const room = list.height - 2 * slotInset(list);
  const most = Math.max(0, list.items.length * row - room);
  const before = Math.max(0, focus - 1) * row;
  const after = (Math.min(list.items.length - 1, focus + 1) + 1) * row;
  let scroll = from;
  if (after - scroll > room) scroll = Math.ceil((after - room) / row) * row;
  if (before < scroll) scroll = before;
  return Math.min(most, Math.max(0, scroll));
}

/**
 * What to say in a scrolling slot so that no line runs under the scroll mark:
 * the text, broken a little short of the slot's edge. A slot whose box and
 * padding come to 14 pixels or more already keeps clear of it and is left alone.
 * `say()` does this for you.
 */
export function nativeScrollText(text: string, slot: TextSlot): string {
  // (Four pixels more than the mark's own inset: a line can come out a pixel
  // or two wider than it was measured for, by the kerning of its last letter.)
  const clear = NATIVE_SCROLL.inset + 4 - slotInset(slot);
  if (clear <= 0) return text;
  const width = slotInner(slot).width - clear;
  return text.split("\n").map((paragraph) =>
    nativeWrap(paragraph, width).map((line, index) => (index > 0 ? line.replace(/^ +/, "") : line)).join("\n")
  ).join("\n");
}

/**
 * What is wrong with saying `text` in `slot`, as the glasses would see it:
 * characters they do not have, more lines than fit (they would show a scroll
 * mark at the slot's right edge), more characters than a container holds.
 * Empty is what you want.
 */
export function nativeProblems(text: string, slot: TextSlot): string[] {
  const problems: string[] = [];
  const missing = nativeMissing(text);
  if (missing) problems.push(`the glasses' font has no ${[...missing].map((ch) => `"${ch}"`).join(", ")}`);
  const inner = slotInner(slot);
  const lines = nativeWrap(text, inner.width).length;
  const room = Math.floor(inner.height / NATIVE_TEXT.lineHeight);
  // More than fits is what a scrolling slot is for.
  if (lines > room && !slot.scroll) problems.push(`${lines} lines in room for ${room}`);
  if (text.length > NATIVE_TEXT.maxLength) problems.push(`${text.length} characters; a container holds ${NATIVE_TEXT.maxLength}`);
  return problems;
}

// ── drawing with characters ──────────────────────────────────────────────────

const LEFT_EIGHTHS = "▏▎▍▌▋▊▉█";
const LOWER_EIGHTHS = "▁▂▃▄▅▆▇█";
/** How wide the block, box and shape characters are. They sit shoulder to shoulder with no gap. */
export const NATIVE_CELL = 20;

/**
 * A bar, as text: `cells` characters long, filled from the left to `fraction`
 * of its length in steps of an eighth of a character — 2.5 px. What is not
 * filled is `track`, a hairline by default; pass `""` for no track.
 *
 * The glasses' font has the block characters for it, and a text update costs
 * about 60 ms where an image costs 150 and up — so a bar made of text can move
 * two or three times as often as one made of pixels, and costs no bytes worth
 * counting. Each character is 20 px wide, so `cells: 10` is a 200 px bar.
 *
 *   say("progress", nativeBar(done / total, 12));
 */
export function nativeBar(fraction: number, cells: number, options: { track?: string } = {}): string {
  const count = Math.max(1, Math.floor(cells));
  const track = options.track ?? "─";
  const eighths = Math.round(Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0)) * count * 8);
  const full = Math.floor(eighths / 8);
  const part = eighths % 8;
  let bar = "█".repeat(full);
  if (part > 0) bar += LEFT_EIGHTHS[part - 1];
  const rest = count - full - (part > 0 ? 1 : 0);
  return track === "" ? bar : bar + track.repeat(Math.max(0, rest));
}

/**
 * A row of columns, as text: one character per value, each filled from the
 * bottom in eight steps. Values are scaled between `min` (default 0) and
 * `max` (default the largest). A level meter, a sparkline, a week of steps.
 *
 *   say("levels", nativeSpark(spectrum));          // ▂▅▇█▆▃▁
 */
export function nativeSpark(values: readonly number[], options: { min?: number; max?: number } = {}): string {
  const min = options.min ?? 0;
  const max = options.max ?? Math.max(min + 1e-9, ...values);
  let out = "";
  for (const value of values) {
    const t = Math.min(1, Math.max(0, (value - min) / (max - min || 1)));
    out += LOWER_EIGHTHS[Math.min(7, Math.max(0, Math.round(t * 8) - 1))];
  }
  return out;
}

/** `filled` of `total` marks, as text: ●●●○○. Pages, steps, a rating. */
export function nativeDots(filled: number, total: number, options: { on?: string; off?: string } = {}): string {
  const on = options.on ?? "●", off = options.off ?? "○";
  const n = Math.min(total, Math.max(0, Math.round(filled)));
  return on.repeat(n) + off.repeat(Math.max(0, total - n));
}

/**
 * Pad `text` with spaces to at least `width` pixels, so that what follows it
 * on the line starts in a column. To within a few pixels: a space is seven.
 *
 *   say("row", nativeTab("Weather", 140) + "29°");
 */
export function nativeTab(text: string, width: number): string {
  let padded = text;
  while (nativeWidth(padded + " ") <= width + 3) padded += " ";
  return padded;
}

/**
 * Set several pieces of text along one line, each starting as near to its
 * pixel position as spaces allow — column headings, labels under a chart.
 *
 *   say("axis", nativeColumns([[0, "00"], [120, "06"], [240, "12"], [360, "18"]]));
 */
export function nativeColumns(parts: ReadonlyArray<readonly [number, string]>): string {
  let line = "";
  for (const [x, text] of parts) {
    while (nativeWidth(line + " ") <= x + 3) line += " ";
    line += text;
  }
  return line;
}

/** A blank exactly one block character wide — the ideographic space. Spaces are 7 px and will not line up; this will. */
export const NATIVE_BLANK = "\u3000";

/** How many lines of text a big character is tall. A slot for them is `textSlot(name, x, y, width, NATIVE_BIG_LINES)`. */
export const NATIVE_BIG_LINES = 5;

// Three cells by five: the smallest grid a digit can be told apart on. A cell
// is one block character — 20 px by a 27 px line — so a digit is 60 by 135.
const BIG: Record<string, readonly string[]> = {
  "0": ["###", "# #", "# #", "# #", "###"], "1": [" # ", "## ", " # ", " # ", "###"], "2": ["###", "  #", "###", "#  ", "###"],
  "3": ["###", "  #", "###", "  #", "###"], "4": ["# #", "# #", "###", "  #", "  #"], "5": ["###", "#  ", "###", "  #", "###"],
  "6": ["###", "#  ", "###", "# #", "###"], "7": ["###", "  #", "  #", "  #", "  #"], "8": ["###", "# #", "###", "# #", "###"],
  "9": ["###", "# #", "###", "  #", "###"],
  ":": [" ", "#", " ", "#", " "], ".": [" ", " ", " ", " ", "#"], ",": [" ", " ", " ", " ", "#"], "'": ["#", "#", " ", " ", " "],
  "!": ["#", "#", "#", " ", "#"], " ": [" ", " ", " ", " ", " "],
  "-": ["  ", "  ", "##", "  ", "  "], "+": ["   ", " # ", "###", " # ", "   "], "=": ["   ", "###", "   ", "###", "   "],
  "/": ["  #", "  #", " # ", "#  ", "#  "], "%": ["# #", "  #", " # ", "#  ", "# #"], "°": ["###", "# #", "###", "   ", "   "],
  "?": ["###", "  #", " ##", "   ", " # "],
  A: ["###", "# #", "###", "# #", "# #"], B: ["## ", "# #", "## ", "# #", "## "], C: ["###", "#  ", "#  ", "#  ", "###"],
  D: ["## ", "# #", "# #", "# #", "## "], E: ["###", "#  ", "## ", "#  ", "###"], F: ["###", "#  ", "## ", "#  ", "#  "],
  G: ["###", "#  ", "# #", "# #", "###"], H: ["# #", "# #", "###", "# #", "# #"], I: ["###", " # ", " # ", " # ", "###"],
  J: ["  #", "  #", "  #", "# #", "###"], K: ["# #", "# #", "## ", "# #", "# #"], L: ["#  ", "#  ", "#  ", "#  ", "###"],
  M: ["#   #", "## ##", "# # #", "#   #", "#   #"], N: ["#  #", "## #", "# ##", "#  #", "#  #"], O: ["###", "# #", "# #", "# #", "###"],
  P: ["###", "# #", "###", "#  ", "#  "], Q: ["###", "# #", "# #", "###", "  #"], R: ["###", "# #", "## ", "# #", "# #"],
  S: ["###", "#  ", "###", "  #", "###"], T: ["###", " # ", " # ", " # ", " # "], U: ["# #", "# #", "# #", "# #", "###"],
  V: ["# #", "# #", "# #", "# #", " # "], W: ["#   #", "#   #", "# # #", "## ##", "#   #"], X: ["# #", "# #", " # ", "# #", "# #"],
  Y: ["# #", "# #", "###", " # ", " # "], Z: ["###", "  #", " # ", "#  ", "###"]
};

/** The characters `nativeBig` can draw. Lowercase letters are drawn as capitals. */
export const NATIVE_BIG_CHARSET: string = Object.keys(BIG).join("");

export interface NativeBigOptions {
  /** What a lit cell is made of. Any character one cell wide: "█" (the default) is solid, "■" and "●" are dots. */
  dot?: string;
  /** Blank cells between one character and the next. Default 1. */
  gap?: number;
}

const bigGlyph = (ch: string): readonly string[] => BIG[ch] ?? BIG[ch.toUpperCase()] ?? BIG["?"];
const bigGap = (options: NativeBigOptions): number => Math.max(0, Math.round(options.gap ?? 1));
const bigDot = (options: NativeBigOptions): string =>
  options.dot !== undefined && [...options.dot].length === 1 && nativeAdvance(options.dot) === NATIVE_CELL ? options.dot : "█";

/** The five rows of cells — "#" lit, " " not — for each character of `text`, side by side. */
function bigRows(glyphs: ReadonlyArray<readonly string[]>, gap: number): string[] {
  const between = " ".repeat(gap);
  return [0, 1, 2, 3, 4].map((row) => glyphs.map((glyph) => glyph[row]).join(between));
}

const bigText = (rows: readonly string[], dot: string): string =>
  rows.map((row) => row.replace(/#/g, dot).replace(/ /g, NATIVE_BLANK)).join("\n");

/**
 * Big characters, as text: each one three block characters wide and five
 * lines tall — 60 px by 135. Digits, capitals and `: . , ' ! - + = / % ° ?`.
 *
 * This is the way to put a large figure on the glasses. A clock or a speed
 * drawn as a picture costs the link a fifth of a second every time it
 * changes; said this way it is one text update — about 90 ms for four digits
 * — so it can change as often as a figure needs to, and the link is free for
 * a touch the rest of the time.
 *
 *   text: [textSlot("clock", 118, 60, nativeBigWidth("00:00"), NATIVE_BIG_LINES)],
 *   say("clock", nativeBig("12:45"));
 *
 * Every row is the same length, so a slot's `align` keeps the rows together.
 * The rows are 20 px tall with 7 px between them: it reads as a display made
 * of bars, and that is the look to design for.
 */
export function nativeBig(text: string, options: NativeBigOptions = {}): string {
  return bigText(bigRows([...text].map(bigGlyph), bigGap(options)), bigDot(options));
}

/** How wide `nativeBig(text)` comes out, in pixels. */
export function nativeBigWidth(text: string, options: NativeBigOptions = {}): number {
  const glyphs = [...text].map(bigGlyph);
  const cells = glyphs.reduce((sum, glyph) => sum + glyph[0].length, 0) + Math.max(0, glyphs.length - 1) * bigGap(options);
  return cells * NATIVE_CELL;
}

// ── moving with characters ───────────────────────────────────────────────────
//
// An image update takes the link 150 ms at the very least, so a picture gets
// five or six frames a second and usually fewer. A text update takes about 60:
// sixteen a second. Motion that is made of text is therefore the motion that
// is smooth on the glasses — and the font is rich enough to make a good deal
// of it. Each of these turns a progress, 0 to 1, into what to say; drive them
// from a `Tween` and the app sends a frame for every step the link has time
// for, each painted for the moment it will land.

/**
 * Fade text in — or, run backwards, out. The glasses have five levels of text
 * brightness, so a fade is five steps: about a third of a second at the pace
 * the link can carry. Returns what to hand `say` after the slot's name:
 *
 *   say("title", ...nativeFade("Harbour Lights", fade.valueAt(now)));
 *
 * At 0 there is nothing; at 1 the text is at `brightness`.
 */
export function nativeFade(text: string, t: number, brightness = 4): [string, number] {
  const top = Math.min(4, Math.max(0, Math.round(brightness)));
  const k = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 1;
  if (k <= 0) return ["", top];
  return [text, Math.min(top, Math.max(0, Math.ceil(k * (top + 1)) - 1))];
}

/**
 * Uncover text from its start, a character at a time — the way a message
 * types itself out, or a line is read to you. Line breaks are kept, so a
 * paragraph fills from the top. Whole at 1, empty at 0.
 *
 *   say("body", nativeReveal(message, typed.valueAt(now)));
 */
export function nativeReveal(text: string, t: number): string {
  const chars = [...text];
  const k = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 1;
  return chars.slice(0, Math.round(k * chars.length)).join("").replace(/\s+$/, "");
}

/**
 * Bring a line in from the right: it starts `distance` pixels along and
 * closes up as `t` goes to 1. The steps are one space wide — five pixels,
 * inside a run of spaces — which with an easing that slows at the end is a
 * line that glides the last of the way.
 *
 *   say("title", nativeSlide(track.title, arriving.valueAt(now)));
 */
export function nativeSlide(text: string, t: number, distance = 60): string {
  const k = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 1;
  const offset = (1 - k) * Math.max(0, distance);
  if (offset < 3 || text === "") return text;
  let lead = " ";
  while (nativeWidth(lead + " ") <= offset + 2) lead += " ";
  return text.split("\n").map((line) => (line === "" ? line : lead + line)).join("\n");
}

/**
 * A figure on its way to a value: what to show at progress `t` of going from
 * `from` to `to`, as a whole number or to `digits` places. For a count that
 * runs up when a screen opens or a total changes.
 */
export function nativeCount(from: number, to: number, t: number, digits = 0): string {
  const k = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 1;
  return (from + (to - from) * k).toFixed(Math.max(0, digits));
}

/**
 * Big characters on their way from one value to another: the characters that
 * differ roll, the way the wheels of a counter do — the old one leaves by the
 * top as the new one comes up from below (`down: true` for the other way),
 * and the rest stay still. `t` runs 0 to 1; there are six steps, so half a
 * second is a roll the link can show every step of.
 *
 *   const roll = shown.at(now);                                  // a StateTransition<string>
 *   say("clock", nativeBigRoll(roll.from, roll.to, roll.t));
 *
 * Both values should be the same shape — the same number of characters, each
 * as wide as the one it replaces, as two times of day are. If they are not,
 * the new one simply takes over half way.
 */
export function nativeBigRoll(from: string, to: string, t: number, options: NativeBigOptions & { down?: boolean } = {}): string {
  const k = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 1;
  if (k >= 1 || from === to) return nativeBig(to, options);
  if (k <= 0) return nativeBig(from, options);
  const a = [...from].map(bigGlyph), b = [...to].map(bigGlyph);
  if (a.length !== b.length || a.some((glyph, i) => glyph[0].length !== b[i][0].length)) return nativeBig(k < 0.5 ? from : to, options);
  // Old, a blank row, new: eleven rows, and a window of five moving down them.
  const step = Math.min(6, Math.max(0, Math.round(k * 6)));
  const glyphs = a.map((glyph, i) => {
    if (glyph === b[i]) return glyph;
    const blank = " ".repeat(glyph[0].length);
    const strip = options.down ? [...b[i], blank, ...glyph] : [...glyph, blank, ...b[i]];
    const top = options.down ? 6 - step : step;
    return strip.slice(top, top + 5);
  });
  return bigText(bigRows(glyphs, bigGap(options)), bigDot(options));
}

/** Frames for `nativeSpinner`: a corner turning, a dot filling, a level rising, a pair of halves. */
export const NATIVE_SPINNERS = {
  corner: "◢◣◤◥",
  dot: "○◎●◎",
  level: "▁▃▅▇▅▃",
  half: "◐◑"
} as const;

/**
 * Something that turns while you wait. One character, changed `period`
 * milliseconds apart — and all the frames of a set are the same width, so
 * nothing beside it moves.
 *
 *   say("status", `${nativeSpinner(now)} Loading`);
 *
 * It keeps itself turning: called from a `render`, it asks to be painted
 * again at its next beat (`requestFrameAt`), and on the glasses each frame is
 * sent to land on the beat. Stop calling it and it stops.
 */
export function nativeSpinner(now: number, frames: string = NATIVE_SPINNERS.corner, period = 160): string {
  const set = [...frames];
  if (set.length === 0) return "";
  const every = Math.max(1, period);
  const beat = Math.floor((Number.isFinite(now) ? Math.max(0, now) : 0) / every);
  requestFrameAt((beat + 1) * every);
  return set[beat % set.length];
}

// ── the preview's drawing of it ──────────────────────────────────────────────

/**
 * Draw text as the glasses would, for the preview: wrapped to the rectangle,
 * clipped to it, at the level the given brightness comes out as.
 *
 * With the stand-in atlas loaded (`fonts/g2-native.json`) every character sits
 * exactly where the firmware puts it. Without it the text is drawn in whatever
 * sans-serif the host has, which gets the line breaks right and the look
 * roughly.
 */
export function drawNativeText(g: GlyphRaster, text: string, rect: Rect, brightness = 4, scroll = 0, clip: Rect = rect): void {
  const level = NATIVE_TEXT.levels[Math.min(4, Math.max(0, Math.round(brightness)))];
  const lines = nativeWrap(text, rect.width);
  // The stand-in atlas has the characters an interface is built from. Anything
  // else the font has — kana, an ideograph — is drawn in whatever the host
  // offers, in the right place.
  const standIn = g.font?.find(NATIVE_STYLE)?.face.glyphs ?? null;
  g.scoped(() => {
    g.clipRect(clip);
    lines.forEach((line, row) => {
      const top = rect.y + row * NATIVE_TEXT.lineHeight - scroll;
      if (top >= clip.y + clip.height || top + NATIVE_TEXT.lineHeight <= clip.y) return;
      const chars = [...line];
      let x = rect.x;
      chars.forEach((ch, i) => {
        if (ch !== " " && ch !== NATIVE_BLANK && nativeSupports(ch)) {
          if (standIn?.[ch]) g.text(ch, x, top, NATIVE_STYLE, level, "left", "top");
          else g.text(ch, x, top + NATIVE_TEXT.baseline - 15, HOST_STYLE, level, "left", "top");
        }
        x += nativeAdvance(ch, chars[i + 1]);
      });
    });
  });
}

/** The box the glasses draw round a container, just inside its rectangle. */
function drawNativeBox(g: GlyphRaster, slot: Rect & Pick<TextSlot, "border" | "borderColor" | "radius">): void {
  const border = Math.min(5, Math.max(0, slot.border ?? 0));
  if (border <= 0) return;
  const half = border / 2;
  g.roundRect(
    { x: slot.x + half, y: slot.y + half, width: slot.width - border, height: slot.height - border },
    Math.max(0, Math.min(10, slot.radius ?? 0) - half),
    { stroke: Math.min(15, Math.max(0, slot.borderColor ?? 15)), width: border }
  );
}

/**
 * Draw a whole text slot as the glasses would: its box, if it has one, what it
 * says inside — moved up by `scroll` pixels — and, when it says more than
 * fits, the mark the glasses put down its right-hand side.
 */
export function drawNativeSlot(g: GlyphRaster, slot: TextSlot, text: string, brightness = 4, scroll = 0): void {
  drawNativeBox(g, slot);
  if (text.trim() === "") return;
  const border = Math.min(5, Math.max(0, slot.border ?? 0));
  // Words are cut off at the box, not at the padding: a line on its way out shows through it.
  const view = { x: slot.x + border, y: slot.y + border, width: slot.width - 2 * border, height: slot.height - 2 * border };
  const range = nativeScrollRange(text, slot);
  const moved = Math.min(range, Math.max(0, scroll));
  drawNativeText(g, text, slotInner(slot), brightness, moved, view);
  if (range > 0) {
    const track = slot.height - 2 * NATIVE_SCROLL.margin;
    const length = Math.max(NATIVE_SCROLL.width, track * view.height / (view.height + range));
    g.roundRect(
      { x: slot.x + slot.width - NATIVE_SCROLL.inset, y: slot.y + NATIVE_SCROLL.margin + (track - length) * moved / range, width: NATIVE_SCROLL.width, height: length },
      1, { fill: NATIVE_SCROLL.level }
    );
  }
}

/**
 * Draw a list as the glasses would, with row `focus` in focus and scrolled
 * `scroll` pixels — by default, as far as it would be had the focus come
 * straight down from the top.
 */
export function drawNativeList(g: GlyphRaster, list: ListSlot, focus = 0, scrolled?: number): void {
  drawNativeBox(g, list);
  const border = Math.min(5, Math.max(0, list.border ?? 0));
  const inner = { x: list.x + slotInset(list), y: list.y + slotInset(list), width: list.width - 2 * slotInset(list), height: list.height - 2 * slotInset(list) };
  const at = Math.min(list.items.length - 1, Math.max(0, Math.round(focus)));
  const scroll = scrolled ?? nativeListScroll(list, at);
  g.scoped(() => {
    g.clipRect({ x: list.x + border, y: list.y + border, width: list.width - 2 * border, height: list.height - 2 * border });
    list.items.forEach((item, index) => {
      const top = inner.y + index * NATIVE_LIST.row - scroll;
      if (top >= list.y + list.height || top + NATIVE_LIST.row <= list.y) return;
      const fitted = Math.min(inner.width, nativeWidth(item) + NATIVE_LIST.fitted);
      const width = list.itemWidth === 0 ? fitted : Math.min(inner.width, list.itemWidth ?? inner.width);
      if (index === at && (list.focusBox ?? true)) {
        g.roundRect({ x: inner.x + 0.5, y: top + 0.5, width: width - 1, height: NATIVE_LIST.row - 1 }, NATIVE_LIST.radius, { stroke: 15, width: 1 });
      }
      // One line, cut off where the list ends: the glasses do not wrap a row.
      const line = { x: inner.x + NATIVE_LIST.textInset, y: top + NATIVE_LIST.textTop, width: 4096, height: NATIVE_TEXT.lineHeight };
      const room = { x: inner.x, y: top, width: inner.width, height: NATIVE_LIST.row };
      drawNativeText(g, item.replace(/\n/g, " "), line, index === at ? NATIVE_LIST.focus : NATIVE_LIST.rest, 0, room);
    });
  });
}

/** What `SimulatedGlasses` hands its text painter: a container, less where it is. */
export interface NativeTextJob {
  content: string;
  brightness: number;
  width: number;
  height: number;
  border?: number;
  borderColor?: number;
  radius?: number;
  padding?: number;
  /** How far the glasses have scrolled it, in pixels. */
  scroll?: number;
  /** For a list: its rows, and which is in focus; `scroll` is how far it is scrolled. `content` and `brightness` are not looked at. */
  list?: { items: readonly string[]; itemWidth?: number; focusBox?: boolean; focus: number };
}

/**
 * A function that draws a text container — or a list — as levels, for
 * `SimulatedGlasses`. Results are kept, so the same words are drawn once.
 * `supersample` should be the app's (2 unless you changed it), so that the two
 * agree to the pixel.
 */
export function nativeTextPainter(font: GlyphFontSet | null = null, supersample = 2): (job: NativeTextJob) => Uint8Array {
  const cache = new Map<string, Uint8Array>();
  const surfaces = new Map<string, GlyphRaster>();
  return (job) => {
    const { content, brightness, width, height } = job;
    const box = `${job.border ?? 0}/${job.borderColor ?? 15}/${job.radius ?? 0}/${job.padding ?? 0}`;
    const key = job.list
      ? `${width}x${height}:${box}:list:${job.list.itemWidth ?? "-"}:${job.list.focusBox ?? true}:${job.list.focus}:${job.scroll ?? "-"}:${job.list.items.join("\u0000")}`
      : `${width}x${height}:${box}:${brightness}:${job.scroll ?? 0}:${content}`;
    const hit = cache.get(key);
    if (hit) return hit;
    let surface = surfaces.get(`${width}x${height}`);
    if (!surface) {
      surface = new GlyphRaster({ width, height, supersample });
      if (font) surface.useFont(font, "auto");
      surfaces.set(`${width}x${height}`, surface);
    }
    surface.clear(0);
    const frame = { name: "", x: 0, y: 0, width, height, border: job.border, borderColor: job.borderColor, radius: job.radius, padding: job.padding };
    if (job.list) drawNativeList(surface, { ...frame, items: job.list.items, itemWidth: job.list.itemWidth, focusBox: job.list.focusBox }, job.list.focus, job.scroll);
    else drawNativeSlot(surface, frame, content, brightness, job.scroll ?? 0);
    const levels = Uint8Array.from(surface.toLevels());
    if (cache.size > 256) cache.clear();
    cache.set(key, levels);
    return levels;
  };
}
