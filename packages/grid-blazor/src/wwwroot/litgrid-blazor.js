//#region ../../node_modules/.pnpm/@lit+reactive-element@2.1.2/node_modules/@lit/reactive-element/css-tag.js
/**
* @license
* Copyright 2019 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/
var t$3 = globalThis, e$5 = t$3.ShadowRoot && (void 0 === t$3.ShadyCSS || t$3.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, s$3 = Symbol(), o$3 = /* @__PURE__ */ new WeakMap();
var n$3 = class {
	constructor(t, e, o) {
		if (this._$cssResult$ = !0, o !== s$3) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = t, this.t = e;
	}
	get styleSheet() {
		let t = this.o;
		const s = this.t;
		if (e$5 && void 0 === t) {
			const e = void 0 !== s && 1 === s.length;
			e && (t = o$3.get(s)), void 0 === t && ((this.o = t = new CSSStyleSheet()).replaceSync(this.cssText), e && o$3.set(s, t));
		}
		return t;
	}
	toString() {
		return this.cssText;
	}
};
var r$3 = (t) => new n$3("string" == typeof t ? t : t + "", void 0, s$3), i$6 = (t, ...e) => {
	return new n$3(1 === t.length ? t[0] : e.reduce((e, s, o) => e + ((t) => {
		if (!0 === t._$cssResult$) return t.cssText;
		if ("number" == typeof t) return t;
		throw Error("Value passed to 'css' function must be a 'css' function result: " + t + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
	})(s) + t[o + 1], t[0]), t, s$3);
}, S$1 = (s, o) => {
	if (e$5) s.adoptedStyleSheets = o.map((t) => t instanceof CSSStyleSheet ? t : t.styleSheet);
	else for (const e of o) {
		const o = document.createElement("style"), n = t$3.litNonce;
		void 0 !== n && o.setAttribute("nonce", n), o.textContent = e.cssText, s.appendChild(o);
	}
}, c$3 = e$5 ? (t) => t : (t) => t instanceof CSSStyleSheet ? ((t) => {
	let e = "";
	for (const s of t.cssRules) e += s.cssText;
	return r$3(e);
})(t) : t;
//#endregion
//#region ../../node_modules/.pnpm/@lit+reactive-element@2.1.2/node_modules/@lit/reactive-element/reactive-element.js
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/ var { is: i$5, defineProperty: e$4, getOwnPropertyDescriptor: h$3, getOwnPropertyNames: r$2, getOwnPropertySymbols: o$2, getPrototypeOf: n$2 } = Object, a$1 = globalThis, c$2 = a$1.trustedTypes, l$2 = c$2 ? c$2.emptyScript : "", p$2 = a$1.reactiveElementPolyfillSupport, d$3 = (t, s) => t, u$2 = {
	toAttribute(t, s) {
		switch (s) {
			case Boolean:
				t = t ? l$2 : null;
				break;
			case Object:
			case Array: t = null == t ? t : JSON.stringify(t);
		}
		return t;
	},
	fromAttribute(t, s) {
		let i = t;
		switch (s) {
			case Boolean:
				i = null !== t;
				break;
			case Number:
				i = null === t ? null : Number(t);
				break;
			case Object:
			case Array: try {
				i = JSON.parse(t);
			} catch (t) {
				i = null;
			}
		}
		return i;
	}
}, f$2 = (t, s) => !i$5(t, s), b$1 = {
	attribute: !0,
	type: String,
	converter: u$2,
	reflect: !1,
	useDefault: !1,
	hasChanged: f$2
};
Symbol.metadata ??= Symbol("metadata"), a$1.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var y$1 = class extends HTMLElement {
	static addInitializer(t) {
		this._$Ei(), (this.l ??= []).push(t);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(t, s = b$1) {
		if (s.state && (s.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(t) && ((s = Object.create(s)).wrapped = !0), this.elementProperties.set(t, s), !s.noAccessor) {
			const i = Symbol(), h = this.getPropertyDescriptor(t, i, s);
			void 0 !== h && e$4(this.prototype, t, h);
		}
	}
	static getPropertyDescriptor(t, s, i) {
		const { get: e, set: r } = h$3(this.prototype, t) ?? {
			get() {
				return this[s];
			},
			set(t) {
				this[s] = t;
			}
		};
		return {
			get: e,
			set(s) {
				const h = e?.call(this);
				r?.call(this, s), this.requestUpdate(t, h, i);
			},
			configurable: !0,
			enumerable: !0
		};
	}
	static getPropertyOptions(t) {
		return this.elementProperties.get(t) ?? b$1;
	}
	static _$Ei() {
		if (this.hasOwnProperty(d$3("elementProperties"))) return;
		const t = n$2(this);
		t.finalize(), void 0 !== t.l && (this.l = [...t.l]), this.elementProperties = new Map(t.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(d$3("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(d$3("properties"))) {
			const t = this.properties, s = [...r$2(t), ...o$2(t)];
			for (const i of s) this.createProperty(i, t[i]);
		}
		const t = this[Symbol.metadata];
		if (null !== t) {
			const s = litPropertyMetadata.get(t);
			if (void 0 !== s) for (const [t, i] of s) this.elementProperties.set(t, i);
		}
		this._$Eh = /* @__PURE__ */ new Map();
		for (const [t, s] of this.elementProperties) {
			const i = this._$Eu(t, s);
			void 0 !== i && this._$Eh.set(i, t);
		}
		this.elementStyles = this.finalizeStyles(this.styles);
	}
	static finalizeStyles(s) {
		const i = [];
		if (Array.isArray(s)) {
			const e = new Set(s.flat(Infinity).reverse());
			for (const s of e) i.unshift(c$3(s));
		} else void 0 !== s && i.push(c$3(s));
		return i;
	}
	static _$Eu(t, s) {
		const i = s.attribute;
		return !1 === i ? void 0 : "string" == typeof i ? i : "string" == typeof t ? t.toLowerCase() : void 0;
	}
	constructor() {
		super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
	}
	_$Ev() {
		this._$ES = new Promise((t) => this.enableUpdating = t), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((t) => t(this));
	}
	addController(t) {
		(this._$EO ??= /* @__PURE__ */ new Set()).add(t), void 0 !== this.renderRoot && this.isConnected && t.hostConnected?.();
	}
	removeController(t) {
		this._$EO?.delete(t);
	}
	_$E_() {
		const t = /* @__PURE__ */ new Map(), s = this.constructor.elementProperties;
		for (const i of s.keys()) this.hasOwnProperty(i) && (t.set(i, this[i]), delete this[i]);
		t.size > 0 && (this._$Ep = t);
	}
	createRenderRoot() {
		const t = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
		return S$1(t, this.constructor.elementStyles), t;
	}
	connectedCallback() {
		this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((t) => t.hostConnected?.());
	}
	enableUpdating(t) {}
	disconnectedCallback() {
		this._$EO?.forEach((t) => t.hostDisconnected?.());
	}
	attributeChangedCallback(t, s, i) {
		this._$AK(t, i);
	}
	_$ET(t, s) {
		const i = this.constructor.elementProperties.get(t), e = this.constructor._$Eu(t, i);
		if (void 0 !== e && !0 === i.reflect) {
			const h = (void 0 !== i.converter?.toAttribute ? i.converter : u$2).toAttribute(s, i.type);
			this._$Em = t, null == h ? this.removeAttribute(e) : this.setAttribute(e, h), this._$Em = null;
		}
	}
	_$AK(t, s) {
		const i = this.constructor, e = i._$Eh.get(t);
		if (void 0 !== e && this._$Em !== e) {
			const t = i.getPropertyOptions(e), h = "function" == typeof t.converter ? { fromAttribute: t.converter } : void 0 !== t.converter?.fromAttribute ? t.converter : u$2;
			this._$Em = e;
			const r = h.fromAttribute(s, t.type);
			this[e] = r ?? this._$Ej?.get(e) ?? r, this._$Em = null;
		}
	}
	requestUpdate(t, s, i, e = !1, h) {
		if (void 0 !== t) {
			const r = this.constructor;
			if (!1 === e && (h = this[t]), i ??= r.getPropertyOptions(t), !((i.hasChanged ?? f$2)(h, s) || i.useDefault && i.reflect && h === this._$Ej?.get(t) && !this.hasAttribute(r._$Eu(t, i)))) return;
			this.C(t, s, i);
		}
		!1 === this.isUpdatePending && (this._$ES = this._$EP());
	}
	C(t, s, { useDefault: i, reflect: e, wrapped: h }, r) {
		i && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(t) && (this._$Ej.set(t, r ?? s ?? this[t]), !0 !== h || void 0 !== r) || (this._$AL.has(t) || (this.hasUpdated || i || (s = void 0), this._$AL.set(t, s)), !0 === e && this._$Em !== t && (this._$Eq ??= /* @__PURE__ */ new Set()).add(t));
	}
	async _$EP() {
		this.isUpdatePending = !0;
		try {
			await this._$ES;
		} catch (t) {
			Promise.reject(t);
		}
		const t = this.scheduleUpdate();
		return null != t && await t, !this.isUpdatePending;
	}
	scheduleUpdate() {
		return this.performUpdate();
	}
	performUpdate() {
		if (!this.isUpdatePending) return;
		if (!this.hasUpdated) {
			if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
				for (const [t, s] of this._$Ep) this[t] = s;
				this._$Ep = void 0;
			}
			const t = this.constructor.elementProperties;
			if (t.size > 0) for (const [s, i] of t) {
				const { wrapped: t } = i, e = this[s];
				!0 !== t || this._$AL.has(s) || void 0 === e || this.C(s, void 0, i, e);
			}
		}
		let t = !1;
		const s = this._$AL;
		try {
			t = this.shouldUpdate(s), t ? (this.willUpdate(s), this._$EO?.forEach((t) => t.hostUpdate?.()), this.update(s)) : this._$EM();
		} catch (s) {
			throw t = !1, this._$EM(), s;
		}
		t && this._$AE(s);
	}
	willUpdate(t) {}
	_$AE(t) {
		this._$EO?.forEach((t) => t.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(t)), this.updated(t);
	}
	_$EM() {
		this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
	}
	get updateComplete() {
		return this.getUpdateComplete();
	}
	getUpdateComplete() {
		return this._$ES;
	}
	shouldUpdate(t) {
		return !0;
	}
	update(t) {
		this._$Eq &&= this._$Eq.forEach((t) => this._$ET(t, this[t])), this._$EM();
	}
	updated(t) {}
	firstUpdated(t) {}
};
y$1.elementStyles = [], y$1.shadowRootOptions = { mode: "open" }, y$1[d$3("elementProperties")] = /* @__PURE__ */ new Map(), y$1[d$3("finalized")] = /* @__PURE__ */ new Map(), p$2?.({ ReactiveElement: y$1 }), (a$1.reactiveElementVersions ??= []).push("2.1.2");
//#endregion
//#region ../../node_modules/.pnpm/lit-html@3.3.2/node_modules/lit-html/lit-html.js
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/
var t$2 = globalThis, i$4 = (t) => t, s$2 = t$2.trustedTypes, e$3 = s$2 ? s$2.createPolicy("lit-html", { createHTML: (t) => t }) : void 0, h$2 = "$lit$", o$1 = `lit$${Math.random().toFixed(9).slice(2)}$`, n$1 = "?" + o$1, r$1 = `<${n$1}>`, l$1 = document, c$1 = () => l$1.createComment(""), a = (t) => null === t || "object" != typeof t && "function" != typeof t, u$1 = Array.isArray, d$2 = (t) => u$1(t) || "function" == typeof t?.[Symbol.iterator], f$1 = "[ 	\n\f\r]", v$1 = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, _ = /-->/g, m$1 = />/g, p$1 = RegExp(`>|${f$1}(?:([^\\s"'>=/]+)(${f$1}*=${f$1}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), g = /'/g, $ = /"/g, y = /^(?:script|style|textarea|title)$/i, x = (t) => (i, ...s) => ({
	_$litType$: t,
	strings: i,
	values: s
}), b = x(1);
x(2);
x(3);
var E = Symbol.for("lit-noChange"), A = Symbol.for("lit-nothing"), C = /* @__PURE__ */ new WeakMap(), P = l$1.createTreeWalker(l$1, 129);
function V(t, i) {
	if (!u$1(t) || !t.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return void 0 !== e$3 ? e$3.createHTML(i) : i;
}
var N = (t, i) => {
	const s = t.length - 1, e = [];
	let n, l = 2 === i ? "<svg>" : 3 === i ? "<math>" : "", c = v$1;
	for (let i = 0; i < s; i++) {
		const s = t[i];
		let a, u, d = -1, f = 0;
		for (; f < s.length && (c.lastIndex = f, u = c.exec(s), null !== u);) f = c.lastIndex, c === v$1 ? "!--" === u[1] ? c = _ : void 0 !== u[1] ? c = m$1 : void 0 !== u[2] ? (y.test(u[2]) && (n = RegExp("</" + u[2], "g")), c = p$1) : void 0 !== u[3] && (c = p$1) : c === p$1 ? ">" === u[0] ? (c = n ?? v$1, d = -1) : void 0 === u[1] ? d = -2 : (d = c.lastIndex - u[2].length, a = u[1], c = void 0 === u[3] ? p$1 : "\"" === u[3] ? $ : g) : c === $ || c === g ? c = p$1 : c === _ || c === m$1 ? c = v$1 : (c = p$1, n = void 0);
		const x = c === p$1 && t[i + 1].startsWith("/>") ? " " : "";
		l += c === v$1 ? s + r$1 : d >= 0 ? (e.push(a), s.slice(0, d) + h$2 + s.slice(d) + o$1 + x) : s + o$1 + (-2 === d ? i : x);
	}
	return [V(t, l + (t[s] || "<?>") + (2 === i ? "</svg>" : 3 === i ? "</math>" : "")), e];
};
var S = class S {
	constructor({ strings: t, _$litType$: i }, e) {
		let r;
		this.parts = [];
		let l = 0, a = 0;
		const u = t.length - 1, d = this.parts, [f, v] = N(t, i);
		if (this.el = S.createElement(f, e), P.currentNode = this.el.content, 2 === i || 3 === i) {
			const t = this.el.content.firstChild;
			t.replaceWith(...t.childNodes);
		}
		for (; null !== (r = P.nextNode()) && d.length < u;) {
			if (1 === r.nodeType) {
				if (r.hasAttributes()) for (const t of r.getAttributeNames()) if (t.endsWith(h$2)) {
					const i = v[a++], s = r.getAttribute(t).split(o$1), e = /([.?@])?(.*)/.exec(i);
					d.push({
						type: 1,
						index: l,
						name: e[2],
						strings: s,
						ctor: "." === e[1] ? I : "?" === e[1] ? L : "@" === e[1] ? z : H
					}), r.removeAttribute(t);
				} else t.startsWith(o$1) && (d.push({
					type: 6,
					index: l
				}), r.removeAttribute(t));
				if (y.test(r.tagName)) {
					const t = r.textContent.split(o$1), i = t.length - 1;
					if (i > 0) {
						r.textContent = s$2 ? s$2.emptyScript : "";
						for (let s = 0; s < i; s++) r.append(t[s], c$1()), P.nextNode(), d.push({
							type: 2,
							index: ++l
						});
						r.append(t[i], c$1());
					}
				}
			} else if (8 === r.nodeType) if (r.data === n$1) d.push({
				type: 2,
				index: l
			});
			else {
				let t = -1;
				for (; -1 !== (t = r.data.indexOf(o$1, t + 1));) d.push({
					type: 7,
					index: l
				}), t += o$1.length - 1;
			}
			l++;
		}
	}
	static createElement(t, i) {
		const s = l$1.createElement("template");
		return s.innerHTML = t, s;
	}
};
function M$1(t, i, s = t, e) {
	if (i === E) return i;
	let h = void 0 !== e ? s._$Co?.[e] : s._$Cl;
	const o = a(i) ? void 0 : i._$litDirective$;
	return h?.constructor !== o && (h?._$AO?.(!1), void 0 === o ? h = void 0 : (h = new o(t), h._$AT(t, s, e)), void 0 !== e ? (s._$Co ??= [])[e] = h : s._$Cl = h), void 0 !== h && (i = M$1(t, h._$AS(t, i.values), h, e)), i;
}
var R = class {
	constructor(t, i) {
		this._$AV = [], this._$AN = void 0, this._$AD = t, this._$AM = i;
	}
	get parentNode() {
		return this._$AM.parentNode;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	u(t) {
		const { el: { content: i }, parts: s } = this._$AD, e = (t?.creationScope ?? l$1).importNode(i, !0);
		P.currentNode = e;
		let h = P.nextNode(), o = 0, n = 0, r = s[0];
		for (; void 0 !== r;) {
			if (o === r.index) {
				let i;
				2 === r.type ? i = new k(h, h.nextSibling, this, t) : 1 === r.type ? i = new r.ctor(h, r.name, r.strings, this, t) : 6 === r.type && (i = new Z(h, this, t)), this._$AV.push(i), r = s[++n];
			}
			o !== r?.index && (h = P.nextNode(), o++);
		}
		return P.currentNode = l$1, e;
	}
	p(t) {
		let i = 0;
		for (const s of this._$AV) void 0 !== s && (void 0 !== s.strings ? (s._$AI(t, s, i), i += s.strings.length - 2) : s._$AI(t[i])), i++;
	}
};
var k = class k {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(t, i, s, e) {
		this.type = 2, this._$AH = A, this._$AN = void 0, this._$AA = t, this._$AB = i, this._$AM = s, this.options = e, this._$Cv = e?.isConnected ?? !0;
	}
	get parentNode() {
		let t = this._$AA.parentNode;
		const i = this._$AM;
		return void 0 !== i && 11 === t?.nodeType && (t = i.parentNode), t;
	}
	get startNode() {
		return this._$AA;
	}
	get endNode() {
		return this._$AB;
	}
	_$AI(t, i = this) {
		t = M$1(this, t, i), a(t) ? t === A || null == t || "" === t ? (this._$AH !== A && this._$AR(), this._$AH = A) : t !== this._$AH && t !== E && this._(t) : void 0 !== t._$litType$ ? this.$(t) : void 0 !== t.nodeType ? this.T(t) : d$2(t) ? this.k(t) : this._(t);
	}
	O(t) {
		return this._$AA.parentNode.insertBefore(t, this._$AB);
	}
	T(t) {
		this._$AH !== t && (this._$AR(), this._$AH = this.O(t));
	}
	_(t) {
		this._$AH !== A && a(this._$AH) ? this._$AA.nextSibling.data = t : this.T(l$1.createTextNode(t)), this._$AH = t;
	}
	$(t) {
		const { values: i, _$litType$: s } = t, e = "number" == typeof s ? this._$AC(t) : (void 0 === s.el && (s.el = S.createElement(V(s.h, s.h[0]), this.options)), s);
		if (this._$AH?._$AD === e) this._$AH.p(i);
		else {
			const t = new R(e, this), s = t.u(this.options);
			t.p(i), this.T(s), this._$AH = t;
		}
	}
	_$AC(t) {
		let i = C.get(t.strings);
		return void 0 === i && C.set(t.strings, i = new S(t)), i;
	}
	k(t) {
		u$1(this._$AH) || (this._$AH = [], this._$AR());
		const i = this._$AH;
		let s, e = 0;
		for (const h of t) e === i.length ? i.push(s = new k(this.O(c$1()), this.O(c$1()), this, this.options)) : s = i[e], s._$AI(h), e++;
		e < i.length && (this._$AR(s && s._$AB.nextSibling, e), i.length = e);
	}
	_$AR(t = this._$AA.nextSibling, s) {
		for (this._$AP?.(!1, !0, s); t !== this._$AB;) {
			const s = i$4(t).nextSibling;
			i$4(t).remove(), t = s;
		}
	}
	setConnected(t) {
		void 0 === this._$AM && (this._$Cv = t, this._$AP?.(t));
	}
};
var H = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(t, i, s, e, h) {
		this.type = 1, this._$AH = A, this._$AN = void 0, this.element = t, this.name = i, this._$AM = e, this.options = h, s.length > 2 || "" !== s[0] || "" !== s[1] ? (this._$AH = Array(s.length - 1).fill(/* @__PURE__ */ new String()), this.strings = s) : this._$AH = A;
	}
	_$AI(t, i = this, s, e) {
		const h = this.strings;
		let o = !1;
		if (void 0 === h) t = M$1(this, t, i, 0), o = !a(t) || t !== this._$AH && t !== E, o && (this._$AH = t);
		else {
			const e = t;
			let n, r;
			for (t = h[0], n = 0; n < h.length - 1; n++) r = M$1(this, e[s + n], i, n), r === E && (r = this._$AH[n]), o ||= !a(r) || r !== this._$AH[n], r === A ? t = A : t !== A && (t += (r ?? "") + h[n + 1]), this._$AH[n] = r;
		}
		o && !e && this.j(t);
	}
	j(t) {
		t === A ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, t ?? "");
	}
};
var I = class extends H {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(t) {
		this.element[this.name] = t === A ? void 0 : t;
	}
};
var L = class extends H {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(t) {
		this.element.toggleAttribute(this.name, !!t && t !== A);
	}
};
var z = class extends H {
	constructor(t, i, s, e, h) {
		super(t, i, s, e, h), this.type = 5;
	}
	_$AI(t, i = this) {
		if ((t = M$1(this, t, i, 0) ?? A) === E) return;
		const s = this._$AH, e = t === A && s !== A || t.capture !== s.capture || t.once !== s.once || t.passive !== s.passive, h = t !== A && (s === A || e);
		e && this.element.removeEventListener(this.name, this, s), h && this.element.addEventListener(this.name, this, t), this._$AH = t;
	}
	handleEvent(t) {
		"function" == typeof this._$AH ? this._$AH.call(this.options?.host ?? this.element, t) : this._$AH.handleEvent(t);
	}
};
var Z = class {
	constructor(t, i, s) {
		this.element = t, this.type = 6, this._$AN = void 0, this._$AM = i, this.options = s;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(t) {
		M$1(this, t);
	}
};
var j$1 = {
	M: h$2,
	P: o$1,
	A: n$1,
	C: 1,
	L: N,
	R,
	D: d$2,
	V: M$1,
	I: k,
	H,
	N: L,
	U: z,
	B: I,
	F: Z
}, B = t$2.litHtmlPolyfillSupport;
B?.(S, k), (t$2.litHtmlVersions ??= []).push("3.3.2");
var D = (t, i, s) => {
	const e = s?.renderBefore ?? i;
	let h = e._$litPart$;
	if (void 0 === h) {
		const t = s?.renderBefore ?? null;
		e._$litPart$ = h = new k(i.insertBefore(c$1(), t), t, void 0, s ?? {});
	}
	return h._$AI(t), h;
};
//#endregion
//#region ../../node_modules/.pnpm/lit-element@4.2.2/node_modules/lit-element/lit-element.js
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/ var s$1 = globalThis;
var i$3 = class extends y$1 {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		const t = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= t.firstChild, t;
	}
	update(t) {
		const r = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(t), this._$Do = D(r, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return E;
	}
};
i$3._$litElement$ = !0, i$3["finalized"] = !0, s$1.litElementHydrateSupport?.({ LitElement: i$3 });
var o = s$1.litElementPolyfillSupport;
o?.({ LitElement: i$3 });
(s$1.litElementVersions ??= []).push("4.2.2");
//#endregion
//#region ../../node_modules/.pnpm/lit-html@3.3.2/node_modules/lit-html/directive.js
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/
var e$2 = (t) => (...e) => ({
	_$litDirective$: t,
	values: e
});
var i$2 = class {
	constructor(t) {}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AT(t, e, i) {
		this._$Ct = t, this._$AM = e, this._$Ci = i;
	}
	_$AS(t, e) {
		return this.update(t, e);
	}
	update(t, e) {
		return this.render(...e);
	}
}, { I: t } = j$1, i$1 = (o) => o, l = (o, t) => void 0 === t ? void 0 !== o?._$litType$ : o?._$litType$ === t, d$1 = (o) => null != o?._$litType$?.h, s = () => document.createComment(""), v = (o, n, e) => {
	const l = o._$AA.parentNode, d = void 0 === n ? o._$AB : n._$AA;
	if (void 0 === e) e = new t(l.insertBefore(s(), d), l.insertBefore(s(), d), o, o.options);
	else {
		const t = e._$AB.nextSibling, n = e._$AM, c = n !== o;
		if (c) {
			let t;
			e._$AQ?.(o), e._$AM = o, void 0 !== e._$AP && (t = o._$AU) !== n._$AU && e._$AP(t);
		}
		if (t !== d || c) {
			let o = e._$AA;
			for (; o !== t;) {
				const t = i$1(o).nextSibling;
				i$1(l).insertBefore(o, d), o = t;
			}
		}
	}
	return e;
}, m = {}, p = (o, t = m) => o._$AH = t, M = (o) => o._$AH, j = (o) => {
	o._$AR();
};
//#endregion
//#region ../../node_modules/.pnpm/lit-html@3.3.2/node_modules/lit-html/directives/cache.js
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/ var d = (t) => d$1(t) ? t._$litType$.h : t.strings, h = e$2(class extends i$2 {
	constructor(t) {
		super(t), this.et = /* @__PURE__ */ new WeakMap();
	}
	render(t) {
		return [t];
	}
	update(s, [e]) {
		const u = l(this.it) ? d(this.it) : null, h = l(e) ? d(e) : null;
		if (null !== u && (null === h || u !== h)) {
			const e = M(s).pop();
			let o = this.et.get(u);
			if (void 0 === o) o = D(A, document.createDocumentFragment()), o.setConnected(!1), this.et.set(u, o);
			p(o, [e]), v(o, void 0, e);
		}
		if (null !== h) {
			if (null === u || u !== h) {
				const t = this.et.get(h);
				if (void 0 !== t) {
					const i = M(t).pop();
					j(s), v(s, void 0, i), p(s, [i]);
				}
			}
			this.it = e;
		} else this.it = void 0;
		return this.render(e);
	}
});
//#endregion
//#region ../../node_modules/.pnpm/lit-html@3.3.2/node_modules/lit-html/directives/guard.js
/**
* @license
* Copyright 2018 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/
var e = {}, i = e$2(class extends i$2 {
	constructor() {
		super(...arguments), this.ot = e;
	}
	render(r, t) {
		return t();
	}
	update(t, [s, e]) {
		if (Array.isArray(s)) {
			if (Array.isArray(this.ot) && this.ot.length === s.length && s.every((r, t) => r === this.ot[t])) return E;
		} else if (this.ot === s) return E;
		return this.ot = Array.isArray(s) ? Array.from(s) : s, this.render(s, e);
	}
});
//#endregion
//#region ../grid-core/dist/model/GridConfig.js
function normalizePageSize(value) {
	return Number.isFinite(value) && value > 0 ? Math.max(1, Math.floor(value)) : 50;
}
function normalizePageIndex(value) {
	return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}
function normalizeConfig(config = {}) {
	return {
		queryMode: config.queryMode === "external" ? "external" : "local",
		quickSearch: {
			visible: config.quickSearch?.visible !== false,
			label: typeof config.quickSearch?.label === "string" && config.quickSearch.label.trim() ? config.quickSearch.label : "Quick search",
			placeholder: typeof config.quickSearch?.placeholder === "string" ? config.quickSearch.placeholder : "Search all columns",
			description: typeof config.quickSearch?.description === "string" ? config.quickSearch.description.trim() : ""
		},
		selection: {
			mode: config.selection?.mode ?? "none",
			checkboxes: config.selection?.checkboxes ?? false,
			rowKey: config.selection?.rowKey,
			scopeKey: config.selection?.scopeKey
		},
		rowHeader: {
			enabled: config.rowHeader?.enabled ?? false,
			width: config.rowHeader?.width ?? 56
		},
		pagination: {
			enabled: config.pagination?.enabled ?? false,
			pageSize: normalizePageSize(config.pagination?.pageSize),
			pageIndex: normalizePageIndex(config.pagination?.pageIndex)
		}
	};
}
//#endregion
//#region ../grid-core/dist/utils/range.js
function getRowRange(startIndex, endIndex) {
	const firstIndex = Math.min(startIndex, endIndex);
	const lastIndex = Math.max(startIndex, endIndex);
	const rowIndexes = /* @__PURE__ */ new Set();
	for (let index = firstIndex; index <= lastIndex; index += 1) rowIndexes.add(index);
	return rowIndexes;
}
//#endregion
//#region ../grid-core/dist/features/selection/selection.js
function createEmptySelection(mode) {
	return {
		mode,
		rowIndex: null,
		columnKey: null,
		anchorRowIndex: null,
		rowIndexes: /* @__PURE__ */ new Set(),
		cells: /* @__PURE__ */ new Set()
	};
}
function getCellKey(rowIndex, columnKey) {
	return `${rowIndex}:${columnKey}`;
}
function getNextRowSelection(selection, mode, rowIndex, intent) {
	if (mode === "row") return {
		...createEmptySelection("row"),
		rowIndex,
		anchorRowIndex: rowIndex,
		rowIndexes: new Set([rowIndex])
	};
	if (mode !== "multi-row") return null;
	if (intent === "range") {
		const anchorRowIndex = selection.anchorRowIndex ?? rowIndex;
		return {
			...createEmptySelection("multi-row"),
			rowIndex,
			anchorRowIndex,
			rowIndexes: getRowRange(anchorRowIndex, rowIndex)
		};
	}
	if (intent === "toggle") {
		const rowIndexes = new Set(selection.rowIndexes);
		if (rowIndexes.has(rowIndex)) rowIndexes.delete(rowIndex);
		else rowIndexes.add(rowIndex);
		return {
			...createEmptySelection("multi-row"),
			rowIndex: rowIndexes.has(rowIndex) ? rowIndex : null,
			anchorRowIndex: rowIndex,
			rowIndexes
		};
	}
	return {
		...createEmptySelection("multi-row"),
		rowIndex,
		anchorRowIndex: rowIndex,
		rowIndexes: new Set([rowIndex])
	};
}
function getNextCellSelection(selection, mode, rowIndex, columnKey) {
	if (mode === "cell") return {
		...createEmptySelection("cell"),
		rowIndex,
		columnKey,
		cells: new Set([getCellKey(rowIndex, columnKey)])
	};
	if (mode !== "multi-cell") return null;
	const cellKey = getCellKey(rowIndex, columnKey);
	const cells = new Set(selection.cells);
	if (cells.has(cellKey)) cells.delete(cellKey);
	else cells.add(cellKey);
	return {
		...createEmptySelection("multi-cell"),
		rowIndex: cells.has(cellKey) ? rowIndex : null,
		columnKey: cells.has(cellKey) ? columnKey : null,
		cells
	};
}
//#endregion
//#region ../grid-core/dist/features/filtering/filtering.js
function getRowFilterValue(row, columnKey) {
	if (row && typeof row === "object" && !Array.isArray(row) && columnKey in row) return row[columnKey];
	return row;
}
function isEmpty(value) {
	return value === null || value === void 0 || value === "";
}
function normalizeText(value) {
	return String(value ?? "").toLocaleLowerCase();
}
function compareValues$1(left, right) {
	if (typeof left === "number") {
		const numericRight = typeof right === "number" ? right : Number(right);
		if (!Number.isNaN(numericRight)) return left - numericRight;
	}
	return normalizeText(left).localeCompare(normalizeText(right));
}
function matchesFilter(value, filter) {
	switch (filter.operator) {
		case "isEmpty": return isEmpty(value);
		case "isNotEmpty": return !isEmpty(value);
		case "contains": return normalizeText(value).includes(normalizeText(filter.value));
		case "equals": return compareValues$1(value, filter.value) === 0;
		case "startsWith": return normalizeText(value).startsWith(normalizeText(filter.value));
		case "endsWith": return normalizeText(value).endsWith(normalizeText(filter.value));
		case "greaterThan": return compareValues$1(value, filter.value) > 0;
		case "greaterThanOrEqual": return compareValues$1(value, filter.value) >= 0;
		case "lessThan": return compareValues$1(value, filter.value) < 0;
		case "lessThanOrEqual": return compareValues$1(value, filter.value) <= 0;
	}
}
function applyFilterData(data, filters) {
	if (filters.length === 0) return data.slice();
	return data.filter((row) => filters.every((filter) => matchesFilter(getRowFilterValue(row, filter.columnKey), filter)));
}
//#endregion
//#region ../grid-core/dist/features/quick-search/quickSearch.js
function normalizeQuery(query) {
	return query.trim().toLocaleLowerCase();
}
function matchesValue(value, query) {
	return (typeof value === "string" || typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") && String(value).toLocaleLowerCase().includes(query);
}
function matchesRow(row, query) {
	if (row && typeof row === "object" && !Array.isArray(row)) return Object.values(row).some((value) => matchesValue(value, query));
	return matchesValue(row, query);
}
function applyQuickSearch(data, query) {
	const normalizedQuery = normalizeQuery(query);
	if (!normalizedQuery) return data.slice();
	return data.filter((row) => matchesRow(row, normalizedQuery));
}
//#endregion
//#region ../grid-core/dist/features/sorting/sorting.js
function getRowSortValue(row, columnKey) {
	if (row && typeof row === "object" && !Array.isArray(row) && columnKey in row) return row[columnKey];
	return row;
}
function normalizeSortValue(value) {
	if (value === null || value === void 0) return "";
	if (typeof value === "number") return value;
	return String(value).toLowerCase();
}
function compareValues(left, right) {
	const normalizedLeft = normalizeSortValue(left);
	const normalizedRight = normalizeSortValue(right);
	if (typeof normalizedLeft === "number" && typeof normalizedRight === "number") return normalizedLeft - normalizedRight;
	return String(normalizedLeft).localeCompare(String(normalizedRight));
}
function applySortData(data, sort) {
	if (!sort.columnKey || !sort.direction) return data.slice();
	return data.slice().sort((a, b) => {
		const comparison = compareValues(getRowSortValue(a, sort.columnKey), getRowSortValue(b, sort.columnKey));
		return sort.direction === "asc" ? comparison : -comparison;
	});
}
//#endregion
//#region ../grid-core/dist/features/transforms/applyDataTransforms.js
function applyDataTransforms(data, quickSearchQuery, filters, sort) {
	let result = data;
	if (quickSearchQuery.trim()) result = applyQuickSearch(result, quickSearchQuery);
	if (filters.length) result = applyFilterData(result, filters);
	if (sort.columnKey && sort.direction) result = applySortData(result, sort);
	return result === data ? data.slice() : result;
}
//#endregion
//#region ../grid-core/dist/features/pagination/pagination.js
function getPageCount(totalRows, pageSize) {
	return totalRows === 0 ? 0 : Math.ceil(totalRows / pageSize);
}
function clampPageIndex(pageIndex, pageCount) {
	return pageCount === 0 ? 0 : Math.min(Math.max(0, pageIndex), pageCount - 1);
}
function createPaginationState(enabled, pageSize, pageIndex = 0, totalRows = 0) {
	const pageCount = getPageCount(totalRows, pageSize);
	return {
		enabled,
		pageSize,
		pageIndex: clampPageIndex(pageIndex, pageCount),
		totalRows,
		pageCount
	};
}
function paginateData(data, pagination) {
	if (!pagination.enabled) return data;
	const start = pagination.pageIndex * pagination.pageSize;
	return data.slice(start, start + pagination.pageSize);
}
//#endregion
//#region ../grid-core/dist/features/selection/selectionCoordination.js
function readKey(row, property) {
	const key = row != null && typeof row === "object" ? Reflect.get(row, property) : null;
	return typeof key === "string" || typeof key === "number" && Number.isFinite(key) ? key : null;
}
/** Indexes are rebuilt on data/view transitions, never on individual clicks. */
function createSelectionCoordination(state) {
	let sourceIndexes = /* @__PURE__ */ new Map();
	let sourceKeys = [];
	let indexedProperty;
	let sourceSelectableCount = 0;
	let freshSourceIndexes = false;
	let displayedSelectableCount = 0;
	let displayedKeys = /* @__PURE__ */ new Map();
	const listeners = /* @__PURE__ */ new Set();
	function keyAt(rowIndex) {
		const property = state.config.selection.rowKey;
		if (property === void 0) return null;
		const key = readKey(state.data[rowIndex], property);
		return key !== null && (sourceIndexes.get(key) ?? -1) >= 0 ? key : null;
	}
	function snapshot() {
		const selection = state.selection;
		const indexes = new Set(selection.rowIndexes);
		for (const cell of selection.cells) indexes.add(Number(cell.slice(0, cell.indexOf(":"))));
		return Object.freeze({
			scopeKey: state.config.selection.scopeKey,
			mode: selection.mode,
			rowIndex: selection.rowIndex,
			columnKey: selection.columnKey,
			anchorRowIndex: selection.anchorRowIndex,
			rowIndexes: Object.freeze([...selection.rowIndexes]),
			cells: Object.freeze([...selection.cells]),
			rows: Object.freeze([...indexes].filter((index) => Number.isInteger(index) && index >= 0 && index < state.data.length).map((rowIndex) => Object.freeze({
				rowIndex,
				row: state.data[rowIndex],
				key: keyAt(rowIndex)
			})))
		});
	}
	let current = snapshot();
	function commit() {
		const next = snapshot();
		if ((next.scopeKey === current.scopeKey || Object.is(next.scopeKey, current.scopeKey)) && next.mode === current.mode && next.rowIndex === current.rowIndex && next.columnKey === current.columnKey && next.anchorRowIndex === current.anchorRowIndex && next.rowIndexes.length === current.rowIndexes.length && next.rowIndexes.every((index, i) => index === current.rowIndexes[i]) && next.cells.length === current.cells.length && next.cells.every((cell, i) => cell === current.cells[i]) && next.rows.length === current.rows.length && next.rows.every((row, i) => row.rowIndex === current.rows[i].rowIndex && row.key === current.rows[i].key && row.row === current.rows[i].row)) return;
		current = next;
		for (const listener of [...listeners]) listener(next);
	}
	function rebuildKeys() {
		const property = state.config.selection.rowKey;
		freshSourceIndexes = true;
		if (property === void 0) {
			sourceIndexes = /* @__PURE__ */ new Map();
			sourceKeys = [];
			indexedProperty = void 0;
			sourceSelectableCount = 0;
			return;
		}
		const rows = state.originalData;
		let firstChanged = 0;
		let changedKey = null;
		let checkedChangedKey = false;
		if (property === indexedProperty) {
			for (; firstChanged < Math.min(rows.length, sourceKeys.length); firstChanged++) {
				changedKey = readKey(rows[firstChanged], property);
				if (changedKey !== sourceKeys[firstChanged]) {
					checkedChangedKey = true;
					break;
				}
			}
			if (firstChanged === rows.length && rows.length === sourceKeys.length) return;
		}
		const nextKeys = sourceKeys.slice(0, firstChanged);
		const nextIndexes = /* @__PURE__ */ new Map();
		let selectableCount = 0;
		for (let index = 0; index < rows.length; index++) {
			const key = index < firstChanged ? nextKeys[index] : index === firstChanged && checkedChangedKey ? changedKey : readKey(rows[index], property);
			if (index >= firstChanged) nextKeys.push(key);
			if (key === null) continue;
			const previous = nextIndexes.get(key);
			if (previous === void 0) {
				nextIndexes.set(key, index);
				selectableCount++;
			} else if (previous >= 0) {
				nextIndexes.set(key, -1);
				selectableCount--;
			}
		}
		sourceKeys = nextKeys;
		sourceIndexes = nextIndexes;
		sourceSelectableCount = selectableCount;
		indexedProperty = property;
	}
	function reconcile(originalOrder = false) {
		if (originalOrder && freshSourceIndexes) {
			displayedKeys = sourceIndexes;
			displayedSelectableCount = sourceSelectableCount;
		} else if (!freshSourceIndexes && state.config.selection.rowKey !== void 0 && state.config.selection.rowKey === indexedProperty && displayedKeys.size > 0 && displayedKeys.size === state.data.length) {
			let replacement = null;
			for (let index = 0; index < state.data.length; index++) {
				const key = keyAt(index);
				if (replacement === null && (key === null || displayedKeys.get(key) !== index)) {
					replacement = /* @__PURE__ */ new Map();
					for (const [priorKey, priorIndex] of displayedKeys) if (priorIndex < index) replacement.set(priorKey, priorIndex);
				}
				if (replacement !== null && key !== null) replacement.set(key, index);
			}
			if (replacement !== null) {
				displayedKeys = replacement;
				displayedSelectableCount = replacement.size;
			}
		} else {
			displayedKeys = /* @__PURE__ */ new Map();
			if (state.config.selection.rowKey !== void 0) for (let index = 0; index < state.data.length; index++) {
				const key = keyAt(index);
				if (key !== null) displayedKeys.set(key, index);
			}
			displayedSelectableCount = displayedKeys.size;
		}
		freshSourceIndexes = false;
		if (state.selection.rowIndexes.size) {
			const remap = /* @__PURE__ */ new Map();
			for (const row of current.rows) {
				const index = state.config.selection.rowKey !== void 0 ? row.key === null ? void 0 : indexForKey(row.key) : state.data[row.rowIndex] === row.row ? row.rowIndex : void 0;
				if (index !== void 0) remap.set(row.rowIndex, index);
			}
			state.selection = {
				...state.selection,
				rowIndexes: new Set([...state.selection.rowIndexes].flatMap((index) => {
					const next = remap.get(index);
					return next === void 0 ? [] : [next];
				})),
				rowIndex: remap.get(state.selection.rowIndex) ?? null,
				anchorRowIndex: remap.get(state.selection.anchorRowIndex) ?? null
			};
			if (!state.selection.rowIndexes.size) state.selection = createEmptySelection(state.selection.mode);
		} else if (state.selection.cells.size && current.rows.some((row) => state.data[row.rowIndex] !== row.row || keyAt(row.rowIndex) !== row.key)) state.selection = createEmptySelection(state.selection.mode);
		commit();
	}
	function indexForKey(key) {
		const index = displayedKeys.get(key);
		return index !== void 0 && index >= 0 ? index : void 0;
	}
	function currentIndexForKey(key) {
		const index = indexForKey(key);
		const sourceIndex = sourceIndexes.get(key);
		const property = state.config.selection.rowKey;
		if (index === void 0 || sourceIndex === void 0 || sourceIndex < 0 || property === void 0 || state.originalData.length !== sourceKeys.length) return void 0;
		const row = state.originalData[sourceIndex];
		return row === state.data[index] && readKey(row, property) === key ? index : void 0;
	}
	return {
		rebuildKeys,
		reconcile,
		commit,
		canSelect: (index) => Number.isInteger(index) && index >= 0 && index < state.data.length && (state.config.selection.rowKey === void 0 || keyAt(index) !== null),
		indexForKey,
		currentIndexForKey,
		getUniqueSourceRow(key) {
			const index = sourceIndexes.get(key);
			const property = state.config.selection.rowKey;
			if (property === void 0 || sourceSelectableCount !== state.originalData.length) return void 0;
			if (index === void 0) return null;
			if (index < 0) return void 0;
			const row = state.originalData[index];
			return readKey(row, property) === key ? row : void 0;
		},
		getSelectableRowCount: () => state.config.selection.rowKey === void 0 ? state.data.length : displayedSelectableCount,
		getSnapshot: () => current,
		subscribe(listener) {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		}
	};
}
//#endregion
//#region ../grid-core/dist/features/query/externalQuery.js
var operators = new Set([
	"contains",
	"equals",
	"startsWith",
	"endsWith",
	"isEmpty",
	"isNotEmpty",
	"greaterThan",
	"greaterThanOrEqual",
	"lessThan",
	"lessThanOrEqual"
]);
var integer = (value, min = 0) => Number.isSafeInteger(value) && value >= min;
function copyQuery(query) {
	if (!query || typeof query.search !== "string" || !integer(query.pageIndex) || !integer(query.pageSize, 1) || !Array.isArray(query.filters) || !query.sort || !(query.sort.columnKey === null && query.sort.direction === null || typeof query.sort.columnKey === "string" && ["asc", "desc"].includes(query.sort.direction))) throw new TypeError("Invalid external query");
	const keys = /* @__PURE__ */ new Set();
	const filters = query.filters.map((filter) => {
		if (!filter || typeof filter.columnKey !== "string" || keys.has(filter.columnKey) || !operators.has(filter.operator) || !(filter.value == null || ["string", "boolean"].includes(typeof filter.value) || typeof filter.value === "number" && Number.isFinite(filter.value))) throw new TypeError("External filters require unique columns and finite JSON scalar values");
		keys.add(filter.columnKey);
		return Object.freeze({
			columnKey: filter.columnKey,
			operator: filter.operator,
			...filter.value !== void 0 ? { value: filter.value } : {}
		});
	});
	return Object.freeze({
		search: query.search,
		filters: Object.freeze(filters),
		sort: Object.freeze({ ...query.sort }),
		pageIndex: query.pageIndex,
		pageSize: query.pageSize
	});
}
var equalQuery = (a, b) => a.search === b.search && a.pageIndex === b.pageIndex && a.pageSize === b.pageSize && a.sort.columnKey === b.sort.columnKey && a.sort.direction === b.sort.direction && a.filters.length === b.filters.length && a.filters.every((filter, i) => filter.columnKey === b.filters[i].columnKey && filter.operator === b.filters[i].operator && Object.is(filter.value, b.filters[i].value));
function createExternalQuery(state, replaceRows) {
	let requestId = 0;
	let query = copyQuery({
		search: "",
		filters: [],
		sort: {
			columnKey: null,
			direction: null
		},
		pageIndex: state.config.pagination.pageIndex,
		pageSize: state.config.pagination.pageSize
	});
	let result = null;
	let terminal = false;
	let used = false;
	let lastInput = null;
	let applying = false;
	let notifying = false;
	const queuedIntents = [];
	const listeners = /* @__PURE__ */ new Set();
	function advance() {
		if (requestId === Number.MAX_SAFE_INTEGER) throw new RangeError("External request identity exhausted; remount the grid");
		requestId += 1;
	}
	function apply() {
		state.quickSearchQuery = query.search;
		state.filters = query.filters.map((filter) => ({ ...filter }));
		state.sort = { ...query.sort };
		const total = result?.total ?? {
			kind: "unknown",
			hasMore: false
		};
		const known = total.kind === "known";
		const totalRows = known ? total.totalRows : -1;
		const pageCount = known ? Math.ceil(totalRows / query.pageSize) : -1;
		state.pagination = {
			enabled: true,
			pageIndex: query.pageIndex,
			pageSize: query.pageSize,
			totalRows,
			pageCount,
			totalKnown: known,
			hasMore: known ? query.pageIndex + 1 < pageCount : total.hasMore
		};
		applying = true;
		try {
			replaceRows(result && !result.loading && !result.error ? [...result.rows] : []);
		} finally {
			applying = false;
		}
	}
	function flush() {
		while (!applying && !notifying && queuedIntents.length) queuedIntents.shift()();
	}
	function intent(changes, reason) {
		if (applying || notifying) {
			queuedIntents.push(() => intent(changes, reason));
			return;
		}
		const next = copyQuery({
			...query,
			...changes
		});
		if (reason !== "refresh" && equalQuery(query, next)) return;
		advance();
		used = true;
		terminal = false;
		query = next;
		const total = (reason === "page" || reason === "refresh" || reason === "page-size") && result?.total.kind === "known" ? result.total : {
			kind: "unknown",
			hasMore: false
		};
		result = Object.freeze({
			requestId,
			query,
			rows: Object.freeze([]),
			total,
			loading: true,
			error: null
		});
		const detail = Object.freeze({
			requestId,
			query,
			reason
		});
		apply();
		notifying = true;
		try {
			for (const listener of [...listeners]) listener(detail);
		} finally {
			notifying = false;
			flush();
		}
	}
	return {
		active: () => state.config.queryMode === "external",
		getQuery: () => Object.freeze({
			requestId,
			query
		}),
		getState: () => result,
		isApplying: () => applying,
		subscribe(listener) {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
		reset() {
			if (used) advance();
			used = true;
			terminal = false;
			query = copyQuery({
				search: "",
				filters: [],
				sort: {
					columnKey: null,
					direction: null
				},
				pageIndex: state.config.pagination.pageIndex,
				pageSize: state.config.pagination.pageSize
			});
			result = null;
			lastInput = null;
			apply();
			flush();
		},
		reconcile: apply,
		commit(input) {
			if (state.config.queryMode !== "external") return false;
			if (applying) return false;
			if (input === lastInput) return false;
			if (!input || !integer(input.requestId)) throw new TypeError("Invalid external requestId");
			if (input.requestId < requestId) return false;
			const next = copyQuery(input.query);
			if (input.requestId === requestId && (!equalQuery(query, next) || terminal)) return false;
			if (!Array.isArray(input.rows) || input.rows.length > next.pageSize || input.loading !== void 0 && typeof input.loading !== "boolean" || input.error != null && typeof input.error !== "string" || !input.total || !["known", "unknown"].includes(input.total.kind) || input.total.kind === "known" && !integer(input.total.totalRows) || input.total.kind === "unknown" && typeof input.total.hasMore !== "boolean") throw new TypeError("Invalid external result");
			if (input.total.kind === "known" && !input.loading && !input.error && input.rows.length > Math.max(0, input.total.totalRows - next.pageIndex * next.pageSize)) throw new TypeError("External rows contradict the exact total");
			if (!equalQuery(query, next)) state.selection = createEmptySelection(state.config.selection.mode);
			used = true;
			lastInput = input;
			requestId = input.requestId;
			query = next;
			terminal = !input.loading;
			result = Object.freeze({
				requestId,
				query,
				rows: Object.freeze([...input.rows]),
				total: Object.freeze({ ...input.total }),
				loading: !!input.loading,
				error: input.error ?? null
			});
			apply();
			flush();
			return true;
		},
		intent
	};
}
//#endregion
//#region ../grid-core/dist/features/editing/source.js
/** @internal Editing shares the validated source index without extending engine contracts. */
var editingSourceRow = Symbol("editing source row");
var editingExternalApply = Symbol("external query applying rows");
function readGridEditingRow(engine, key) {
	return engine[editingSourceRow]?.(key);
}
function isGridEditingExternalApply(engine) {
	return engine[editingExternalApply]?.() ?? false;
}
//#endregion
//#region ../grid-core/dist/core/createGridEngine.js
function createGridEngine(config = {}) {
	const initialConfig = normalizeConfig(config);
	const state = {
		config: initialConfig,
		originalData: [],
		transformedData: [],
		data: [],
		sort: {
			columnKey: null,
			direction: null
		},
		quickSearchQuery: "",
		filters: [],
		pagination: createPaginationState(initialConfig.pagination.enabled, initialConfig.pagination.pageSize, initialConfig.pagination.pageIndex),
		selection: createEmptySelection(initialConfig.selection.mode)
	};
	const coordination = createSelectionCoordination(state);
	const external = createExternalQuery(state, (rows) => {
		state.originalData = rows;
		state.transformedData = rows;
		state.data = rows;
		coordination.rebuildKeys();
		coordination.reconcile(true);
	});
	if (external.active()) external.reset();
	function refreshData() {
		if (external.active()) {
			external.reconcile();
			return;
		}
		state.transformedData = applyDataTransforms(state.originalData, state.quickSearchQuery, state.filters, state.sort);
		const pageCount = Math.ceil(state.transformedData.length / state.pagination.pageSize);
		state.pagination = {
			...state.pagination,
			totalRows: state.transformedData.length,
			pageCount,
			pageIndex: clampPageIndex(state.pagination.pageIndex, pageCount)
		};
		state.data = paginateData(state.transformedData, state.pagination);
		coordination.reconcile(!state.pagination.enabled && !state.quickSearchQuery.trim() && state.filters.length === 0 && (!state.sort.columnKey || !state.sort.direction));
	}
	function resetPage() {
		state.pagination = {
			...state.pagination,
			pageIndex: 0
		};
	}
	const engine = {
		setExternalState: external.commit,
		getExternalState: external.getState,
		getQuery: external.getQuery,
		onQueryChange: external.subscribe,
		refreshQuery() {
			if (external.active()) external.intent({}, "refresh");
		},
		refreshData() {
			if (external.active()) return false;
			engine.setData(state.originalData);
			return true;
		},
		getDisplayedRowIndexForKey(key) {
			return coordination.currentIndexForKey(key);
		},
		[editingSourceRow]: coordination.getUniqueSourceRow,
		[editingExternalApply]: external.isApplying,
		setConfig(config) {
			const nextConfig = normalizeConfig(config);
			const previousConfig = state.config;
			const modeChanged = state.config.queryMode !== nextConfig.queryMode;
			const scopeChanged = state.config.selection.scopeKey !== nextConfig.selection.scopeKey && !Object.is(state.config.selection.scopeKey, nextConfig.selection.scopeKey);
			const reset = state.selection.mode !== nextConfig.selection.mode || state.config.selection.rowKey !== nextConfig.selection.rowKey || scopeChanged;
			const keyChanged = state.config.selection.rowKey !== nextConfig.selection.rowKey;
			if (reset) state.selection = createEmptySelection(nextConfig.selection.mode);
			state.config = nextConfig;
			if (external.active()) {
				if (modeChanged || reset) external.reset();
				else external.reconcile();
				return;
			}
			if (modeChanged) {
				external.reset();
				state.quickSearchQuery = "";
				state.filters = [];
				state.sort = {
					columnKey: null,
					direction: null
				};
			}
			if (keyChanged) coordination.rebuildKeys();
			if (modeChanged || previousConfig.pagination.enabled !== nextConfig.pagination.enabled || previousConfig.pagination.pageSize !== nextConfig.pagination.pageSize || previousConfig.pagination.pageIndex !== nextConfig.pagination.pageIndex) state.pagination = createPaginationState(nextConfig.pagination.enabled, nextConfig.pagination.pageSize, nextConfig.pagination.pageIndex, state.transformedData.length);
			if (modeChanged) refreshData();
			else {
				state.data = paginateData(state.transformedData, state.pagination);
				coordination.reconcile();
			}
		},
		getConfig() {
			return state.config;
		},
		setData(data) {
			if (external.active()) return;
			const sameSource = state.originalData === data;
			state.originalData = data ?? [];
			coordination.rebuildKeys();
			if (!sameSource) resetPage();
			refreshData();
		},
		getRows() {
			return state.data;
		},
		setQuickSearch(query) {
			if (external.active()) {
				const search = typeof query === "string" ? query : "";
				if (search === state.quickSearchQuery) return;
				external.intent({
					search,
					pageIndex: 0
				}, "search");
				return;
			}
			state.quickSearchQuery = typeof query === "string" ? query : "";
			resetPage();
			refreshData();
		},
		clearQuickSearch() {
			if (external.active()) {
				engine.setQuickSearch("");
				return;
			}
			state.quickSearchQuery = "";
			resetPage();
			refreshData();
		},
		getQuickSearch() {
			return state.quickSearchQuery;
		},
		setFilter(filter) {
			if (external.active()) {
				const previous = state.filters.find((item) => item.columnKey === filter.columnKey);
				if (previous && previous.operator === filter.operator && Object.is(previous.value, filter.value)) return;
				external.intent({
					filters: [...state.filters.filter((item) => item.columnKey !== filter.columnKey), { ...filter }],
					pageIndex: 0
				}, "filter");
				return;
			}
			state.filters = [...state.filters.filter((item) => item.columnKey !== filter.columnKey), { ...filter }];
			resetPage();
			refreshData();
		},
		clearFilter(columnKey) {
			if (external.active()) {
				const filters = columnKey ? state.filters.filter((item) => item.columnKey !== columnKey) : [];
				if (filters.length === state.filters.length) return;
				external.intent({
					filters,
					pageIndex: 0
				}, "filter");
				return;
			}
			state.filters = columnKey ? state.filters.filter((item) => item.columnKey !== columnKey) : [];
			resetPage();
			refreshData();
		},
		getFilters() {
			return state.filters.slice();
		},
		setPage(pageIndex) {
			const nextPageIndex = Number.isFinite(pageIndex) ? Math.max(0, Math.floor(pageIndex)) : 0;
			if (external.active()) {
				const pagination = state.pagination;
				if (!Number.isSafeInteger(nextPageIndex) || nextPageIndex === pagination.pageIndex) return;
				if (nextPageIndex > pagination.pageIndex && (pagination.totalKnown ? nextPageIndex >= pagination.pageCount : !pagination.hasMore || nextPageIndex > pagination.pageIndex + 1)) return;
				external.intent({ pageIndex: nextPageIndex }, "page");
				return;
			}
			state.pagination = {
				...state.pagination,
				pageIndex: clampPageIndex(nextPageIndex, state.pagination.pageCount)
			};
			state.data = paginateData(state.transformedData, state.pagination);
			coordination.reconcile();
		},
		setPageSize(pageSize) {
			if (!Number.isFinite(pageSize) || pageSize <= 0) return;
			if (external.active()) {
				const size = Math.max(1, Math.floor(pageSize));
				if (!Number.isSafeInteger(size) || size === state.pagination.pageSize) return;
				external.intent({
					pageSize: size,
					pageIndex: 0
				}, "page-size");
				return;
			}
			state.pagination = {
				...state.pagination,
				pageSize: Math.max(1, Math.floor(pageSize)),
				pageIndex: 0
			};
			refreshData();
		},
		getPagination() {
			return { ...state.pagination };
		},
		getTotalRowCount() {
			return state.pagination.totalRows;
		},
		sortBy(columnKey, direction) {
			if (external.active()) {
				if (state.sort.columnKey === columnKey && state.sort.direction === direction) return;
				external.intent({
					sort: {
						columnKey,
						direction
					},
					pageIndex: 0
				}, "sort");
				return;
			}
			state.sort = {
				columnKey,
				direction
			};
			resetPage();
			refreshData();
		},
		clearSort() {
			if (external.active()) {
				if (state.sort.columnKey === null) return;
				external.intent({
					sort: {
						columnKey: null,
						direction: null
					},
					pageIndex: 0
				}, "sort");
				return;
			}
			state.sort = {
				columnKey: null,
				direction: null
			};
			resetPage();
			refreshData();
		},
		getSort() {
			return state.sort;
		},
		getRowCount() {
			return state.data.length;
		},
		getSelectableRowCount: coordination.getSelectableRowCount,
		getVisibleRows(startIndex, endIndex) {
			return state.data.slice(startIndex, endIndex);
		},
		selectRow(rowIndex, intent = "replace") {
			if (state.config.selection.rowKey !== void 0 && !coordination.canSelect(rowIndex)) return;
			const nextSelection = getNextRowSelection(state.selection, state.config.selection.mode, rowIndex, intent);
			if (nextSelection) {
				state.selection = nextSelection;
				for (const index of state.selection.rowIndexes) if (state.config.selection.rowKey !== void 0 && !coordination.canSelect(index)) state.selection.rowIndexes.delete(index);
				coordination.commit();
			}
		},
		selectRowByKey(key, intent = "replace") {
			const index = coordination.indexForKey(key);
			if (index === void 0 || !["row", "multi-row"].includes(state.selection.mode)) return false;
			engine.selectRow(index, intent);
			return true;
		},
		getSelectionSnapshot: coordination.getSnapshot,
		onSelectionChange: coordination.subscribe,
		selectAllRows() {
			if (state.config.selection.mode !== "multi-row") return;
			const rowIndexes = /* @__PURE__ */ new Set();
			for (let rowIndex = 0; rowIndex < state.data.length; rowIndex += 1) if (coordination.canSelect(rowIndex)) rowIndexes.add(rowIndex);
			state.selection = {
				...createEmptySelection("multi-row"),
				rowIndex: [...rowIndexes].at(-1) ?? null,
				anchorRowIndex: rowIndexes.values().next().value ?? null,
				rowIndexes
			};
			coordination.commit();
		},
		selectCell(rowIndex, columnKey) {
			if (state.config.selection.rowKey !== void 0 && !coordination.canSelect(rowIndex)) return;
			const nextSelection = getNextCellSelection(state.selection, state.config.selection.mode, rowIndex, columnKey);
			if (nextSelection) {
				state.selection = nextSelection;
				coordination.commit();
			}
		},
		clearSelection() {
			state.selection = createEmptySelection(state.config.selection.mode);
			coordination.commit();
		},
		getSelection() {
			return {
				...state.selection,
				rowIndexes: new Set(state.selection.rowIndexes),
				cells: new Set(state.selection.cells)
			};
		},
		isRowSelected(rowIndex) {
			return (state.selection.mode === "row" || state.selection.mode === "multi-row") && state.selection.rowIndexes.has(rowIndex);
		},
		isCellSelected(rowIndex, columnKey) {
			return (state.selection.mode === "cell" || state.selection.mode === "multi-cell") && state.selection.cells.has(getCellKey(rowIndex, columnKey));
		}
	};
	return engine;
}
//#endregion
//#region ../grid-core/dist/features/editing/validation.js
var numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
var calendar = /^(\d{4})-(\d{2})-(\d{2})$/;
var maxSnapshotDepth = 16;
var maxSnapshotEntries = 2048;
var maxSnapshotCharacters = 65536;
var empty$2 = Object.freeze([]);
var emptyValues = /* @__PURE__ */ new Map();
function isEditScalar(value) {
	return value === null || typeof value === "string" || typeof value === "boolean" || typeof value === "number" && Number.isFinite(value);
}
function calendarDate(value) {
	const parts = calendar.exec(value);
	if (!parts || parts[0] !== value) return false;
	const year = Number(parts[1]);
	const month = Number(parts[2]);
	const day = Number(parts[3]);
	if (year === 0 || month < 1 || month > 12 || day < 1) return false;
	const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
	return day <= (month === 2 ? leap ? 29 : 28 : [
		4,
		6,
		9,
		11
	].includes(month) ? 30 : 31);
}
function parseEditorValue(editor, raw) {
	if (editor.kind === "text") return typeof raw === "string" || raw === null ? {
		ok: true,
		value: raw
	} : {
		ok: false,
		code: "text",
		message: "Enter text."
	};
	if (editor.kind === "select") return isEditScalar(raw) && editor.options.some((option) => Object.is(option.value, raw)) ? {
		ok: true,
		value: raw
	} : {
		ok: false,
		code: "option",
		message: "Choose an available option."
	};
	if (editor.nullable && (raw === null || raw === "" && editor.kind !== "checkbox")) return {
		ok: true,
		value: null
	};
	if (editor.kind === "checkbox") return typeof raw === "boolean" ? {
		ok: true,
		value: raw
	} : {
		ok: false,
		code: "boolean",
		message: "Choose a check state."
	};
	if (editor.kind === "number") {
		const parsed = typeof raw === "number" ? raw : typeof raw === "string" && numeric.exec(raw)?.[0] === raw ? Number(raw) : NaN;
		return Number.isFinite(parsed) ? {
			ok: true,
			value: parsed
		} : {
			ok: false,
			code: "number",
			message: "Enter a finite number."
		};
	}
	return typeof raw === "string" && calendarDate(raw) ? {
		ok: true,
		value: raw
	} : {
		ok: false,
		code: "date",
		message: "Enter a valid date in YYYY-MM-DD format."
	};
}
function canEditScalar(editor, value) {
	return editor.kind === "select" ? isEditScalar(value) : parseEditorValue(editor, value).ok && (value === null || typeof value === (editor.kind === "checkbox" ? "boolean" : editor.kind === "number" ? "number" : "string"));
}
function editingIssue(target, code, message, source) {
	return Object.freeze({
		target: Object.freeze(target),
		code,
		message,
		source
	});
}
function builtInRules(editor, rules, value) {
	if (rules.required && (value === null || typeof value === "string" && !value.trim())) return {
		code: "required",
		message: "Enter a value."
	};
	if (value === null) return void 0;
	const compare = (limit) => {
		if (typeof value === "number" && typeof limit === "number" && Number.isFinite(limit)) return value - limit;
		if (editor.kind === "date" && typeof value === "string" && typeof limit === "string" && calendarDate(limit)) return value === limit ? 0 : value < limit ? -1 : 1;
		return 0;
	};
	if (compare(rules.min) < 0) return {
		code: "min",
		message: `Enter a value of at least ${rules.min}.`
	};
	if (compare(rules.max) > 0) return {
		code: "max",
		message: `Enter a value no greater than ${rules.max}.`
	};
	if (typeof value === "string" && (rules.minLength !== void 0 || rules.maxLength !== void 0)) {
		let length = 0;
		for (const _ of value) length++;
		if (rules.minLength !== void 0 && length < rules.minLength) return {
			code: "min-length",
			message: `Enter at least ${rules.minLength} characters.`
		};
		if (rules.maxLength !== void 0 && length > rules.maxLength) return {
			code: "max-length",
			message: `Enter no more than ${rules.maxLength} characters.`
		};
	}
}
function snapshotter() {
	let remaining = maxSnapshotEntries;
	let characters = maxSnapshotCharacters;
	const open = /* @__PURE__ */ new Set();
	function copy(input, depth = 0) {
		if (--remaining < 0 || depth > maxSnapshotDepth) throw TypeError("Snapshot limit");
		if (typeof input === "string" && (characters -= input.length) < 0) throw TypeError("Snapshot text limit");
		if (input === void 0 || isEditScalar(input)) return input;
		if (!input || typeof input !== "object" || open.has(input)) throw TypeError("Unsupported snapshot value");
		open.add(input);
		try {
			if (Array.isArray(input)) {
				if (input.length > remaining || Reflect.ownKeys(input).length > input.length + 1) throw TypeError("Unsupported snapshot array");
				const output = [];
				for (let index = 0; index < input.length; index++) {
					const property = Object.getOwnPropertyDescriptor(input, String(index));
					if (!property || !("value" in property)) throw TypeError("Invalid snapshot array item");
					output.push(copy(property.value, depth + 1));
				}
				return Object.freeze(output);
			}
			const prototype = Object.getPrototypeOf(input);
			if (prototype !== null && prototype !== Object.prototype) throw TypeError("Unsupported snapshot record");
			const result = Object.create(null);
			const keys = Reflect.ownKeys(input);
			if (keys.length > remaining) throw TypeError("Snapshot limit");
			for (const key of keys) {
				const property = Object.getOwnPropertyDescriptor(input, key);
				if (typeof key !== "string" || !property || !("value" in property) || (characters -= key.length) < 0) throw TypeError("Unsupported snapshot property");
				result[key] = copy(property.value, depth + 1);
			}
			return Object.freeze(result);
		} finally {
			open.delete(input);
		}
	}
	return {
		copy,
		size: () => ({
			entries: maxSnapshotEntries - remaining,
			characters: maxSnapshotCharacters - characters
		})
	};
}
function captureDependencies(rules, row, read, revision) {
	const snapshot = snapshotter();
	if ((rules.columns?.length ?? 0) > maxSnapshotEntries) throw TypeError("Too many validation dependencies");
	const columns = (rules.columns ?? empty$2).slice();
	const values = /* @__PURE__ */ new Map();
	for (const key of columns) if (!values.has(key)) {
		snapshot.copy(key);
		values.set(key, snapshot.copy(read(key)));
	}
	const fields = rules.project ? snapshot.copy(rules.project(row)) : void 0;
	return {
		columns,
		revisions: columns.map(revision),
		project: rules.project,
		values,
		fields,
		...snapshot.size()
	};
}
function matchesDependencies(rules, retained, revision) {
	const columns = rules.columns ?? empty$2;
	return rules.project === retained.project && retained.columns.length === columns.length && columns.every((key, index) => key === retained.columns[index] && Object.is(revision(key), retained.revisions[index]));
}
var SingleDependency = class {
	constructor(key, value) {
		this.key = key;
		this.value = value;
		this.size = 1;
	}
	has(key) {
		return this.key === key;
	}
	get(key) {
		return this.has(key) ? this.value : void 0;
	}
	*keys() {
		yield this.key;
	}
	*[Symbol.iterator]() {
		yield [this.key, this.value];
	}
};
function contextFor(rowKey, snapshot, extend) {
	let undeclared = false;
	return {
		context: Object.freeze(extend({
			rowKey,
			fields: snapshot.fields,
			getValue(key) {
				if (typeof key === "string" && key === snapshot.ownColumn) return snapshot.proposed;
				if (!snapshot.values.has(key)) {
					undeclared = true;
					throw TypeError("Undeclared validation dependency");
				}
				return snapshot.values.get(key);
			}
		})),
		checked(result) {
			if (undeclared) throw TypeError("Undeclared validation dependency");
			return result;
		}
	};
}
function extendContext(address, originalValue, proposedValue) {
	return (common) => address ? {
		...common,
		address,
		originalValue,
		proposedValue
	} : common;
}
function validationFailure(target) {
	return editingIssue(target, "validation-failed", "This value could not be validated.", "validator");
}
function validationFeedback(result, target, rowKey, hasColumn) {
	if (result === void 0) return empty$2;
	if (!Array.isArray(result) || result.length > maxSnapshotEntries) throw TypeError("Invalid validation result");
	const issues = [];
	let textLength = 0;
	for (const item of result) {
		const code = item && Object.getOwnPropertyDescriptor(item, "code")?.value;
		const message = item && Object.getOwnPropertyDescriptor(item, "message")?.value;
		const column = item && Object.getOwnPropertyDescriptor(item, "columnKey");
		const columnKey = column?.value;
		if (typeof code !== "string" || !code.trim() || typeof message !== "string" || !message.trim() || (textLength += code.length + message.length) > maxSnapshotCharacters || column && !("value" in column) || columnKey !== void 0 && (typeof columnKey !== "string" || !hasColumn(columnKey))) throw TypeError("Invalid validation message");
		const affected = columnKey === void 0 ? target : {
			kind: "cell",
			address: Object.freeze({
				rowKey,
				columnKey
			})
		};
		issues.push(editingIssue(affected, code, message, "validator"));
	}
	return Object.freeze(issues);
}
function prepareAsync(target, rowKey, snapshot, validators, extend, size) {
	const rules = validators.slice();
	return {
		target,
		rowKey,
		snapshot,
		rules,
		size,
		launch(index, signal) {
			const captured = contextFor(rowKey, snapshot, extend);
			return Promise.resolve(rules[index](captured.context, signal)).then(captured.checked);
		}
	};
}
function validateEdit(input) {
	const cellTarget = Object.freeze({
		kind: "cell",
		address: input.address
	});
	if (input.rules) {
		const message = builtInRules(input.editor, input.rules, input.proposed);
		if (message) return Object.freeze([editingIssue(cellTarget, message.code, message.message, "rule")]);
	}
	if (!input.cell?.sync?.length && !input.rowRules?.sync?.length && !(input.prepare && (input.cell?.async?.length || input.rowRules?.async?.length))) return empty$2;
	const issues = [];
	let plans;
	function run(rules, target) {
		const asyncRules = input.prepare ? rules?.async : void 0;
		if (!rules?.sync?.length && !asyncRules?.length) return;
		if (input.current?.() === false) return;
		try {
			if (asyncRules && asyncRules.length > 32) throw TypeError("Too many asynchronous validation rules");
			if ((rules.columns?.length ?? 0) > maxSnapshotEntries) throw TypeError("Too many validation dependencies");
			const retained = input.retained?.(rules, target);
			if (input.retained && (rules.columns?.length || rules.project) && !retained) {
				issues.push(editingIssue(target, "dependency-unavailable", "Load this row again to validate its changes.", "rule"));
				return;
			}
			const { copy: snapshot, size } = snapshotter();
			const ownColumn = target.kind === "cell" ? input.address.columnKey : void 0;
			let values;
			let single;
			for (const key of rules.columns ?? empty$2) {
				if (typeof key !== "string" || !input.hasColumn(key)) throw TypeError("Unknown validation dependency");
				if (ownColumn === key || values?.has(key) || single?.has(key)) continue;
				const staged = retained ? input.readStaged?.(key) : void 0;
				const value = snapshot(key === input.address.columnKey ? input.proposed : retained ? staged !== void 0 ? staged : retained.values.get(key) : input.read(key));
				if (values) values.set(key, value);
				else if (single) {
					values = new Map(single);
					values.set(key, value);
				} else single = new SingleDependency(key, value);
			}
			const fields = rules.project ? snapshot(retained ? retained.fields : rules.project(input.row)) : void 0;
			const original = target.kind === "cell" ? snapshot(input.original) : void 0;
			const proposed = target.kind === "cell" ? snapshot(input.proposed) : void 0;
			const address = target.kind === "cell" ? target.address : void 0;
			const rowKey = input.address.rowKey;
			const detached = {
				values: values ?? single ?? emptyValues,
				fields,
				original,
				proposed,
				ownColumn
			};
			const extend = extendContext(address, original, proposed);
			for (const validator of rules.sync ?? empty$2) {
				if (input.current?.() === false) return;
				const captured = contextFor(rowKey, detached, extend);
				const result = validator(captured.context);
				if (result && typeof result === "object" && !Array.isArray(result)) Promise.resolve(result).catch(() => {});
				for (const issue of validationFeedback(captured.checked(result), target, rowKey, input.hasColumn)) issues.push(issue);
			}
			if (asyncRules?.length) {
				const { entries, characters } = size();
				plans ??= [];
				plans.push(prepareAsync(target, rowKey, detached, asyncRules, extend, entries * 48 + characters * 2));
			}
		} catch {
			issues.push(validationFailure(target));
		}
	}
	run(input.cell, cellTarget);
	run(input.rowRules, Object.freeze({
		kind: "row",
		rowKey: input.address.rowKey
	}));
	if (issues.length) return Object.freeze(issues);
	if (plans && input.current?.() !== false) for (const plan of plans) input.prepare?.(plan);
	return empty$2;
}
//#endregion
//#region ../grid-core/dist/features/editing/remoteDependencies.js
var entryLimit = 65536;
var characterLimit = 262144;
/** Store declared dependencies for current dirty rows. Borrowed rows stay with the model. */
function createRemoteDependencies() {
	const rows = /* @__PURE__ */ new Map();
	let entries = 0;
	let characters = 0;
	function replace(previous, next) {
		entries -= previous?.entries ?? 0;
		characters -= previous?.characters ?? 0;
		if (next && entries + next.entries <= entryLimit && characters + next.characters <= characterLimit) {
			entries += next.entries;
			characters += next.characters;
			return next;
		}
	}
	return {
		get: (key) => rows.get(key),
		setRow(key, versionRule, version, validation) {
			let row = rows.get(key);
			if (!row) rows.set(key, row = {
				version,
				versionRule,
				cells: /* @__PURE__ */ new Map()
			});
			row.version = version;
			row.versionRule = versionRule;
			row.validation = replace(row.validation, validation);
		},
		setCell(key, column, validation) {
			const row = rows.get(key);
			if (!row) return;
			const next = replace(row.cells.get(column), validation);
			if (next) row.cells.set(column, next);
			else row.cells.delete(column);
		},
		delete(key, column, lastCell) {
			const row = rows.get(key);
			if (!row) return;
			replace(row.cells.get(column));
			row.cells.delete(column);
			if (lastCell) {
				replace(row.validation);
				rows.delete(key);
			}
		},
		clear() {
			rows.clear();
			entries = characters = 0;
		}
	};
}
//#endregion
//#region ../grid-core/dist/features/editing/asyncValidation.js
var snapshotBudget = 8 * 1024 * 1024;
var feedbackBudget = 1048576;
var empty$1 = Object.freeze([]);
function equalValue(a, b) {
	if (Object.is(a, b)) return true;
	if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
	const keys = Object.keys(a);
	return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && equalValue(a[key], b[key]));
}
function samePlan(a, b) {
	const left = a.snapshot;
	const right = b.snapshot;
	if (!Object.is(left.original, right.original) || !Object.is(left.proposed, right.proposed) || a.rules.length !== b.rules.length || a.rules.some((rule, index) => rule !== b.rules[index]) || left.values.size !== right.values.size || !equalValue(left.fields, right.fields)) return false;
	for (const [column, value] of left.values) if (!right.values.has(column) || !equalValue(value, right.values.get(column))) return false;
	return true;
}
function columnOf(plan) {
	return plan.target.kind === "cell" ? plan.target.address.columnKey : void 0;
}
function cellFor(row, column) {
	return row?.first && columnOf(row.first.plan) === column ? row.first : row?.cells?.get(column);
}
function* rowEntries(row) {
	if (row.row) yield row.row;
	if (row.first) yield row.first;
	if (row.cells) yield* row.cells.values();
}
function createAsyncValidation(pool, hasColumn, notify) {
	const rows = /* @__PURE__ */ new Map();
	let pending = 0;
	let retained = 0;
	let feedbackCharacters = 0;
	let invalid = 0;
	function remove(entry) {
		if (!entry.active) return;
		entry.active = false;
		retained -= entry.plan.size;
		feedbackCharacters -= entry.feedbackCharacters;
		if (entry.issues.length) invalid--;
		if (entry.pending) pending--;
		const row = rows.get(entry.plan.rowKey);
		const column = columnOf(entry.plan);
		if (column === void 0) row.row = void 0;
		else if (row.first === entry) {
			const next = row.cells?.entries().next().value;
			row.first = next?.[1];
			if (next) row.cells?.delete(next[0]);
		} else row.cells?.delete(column);
		if (row.dependents) for (const key of entry.plan.snapshot.values.keys()) {
			const entries = row.dependents.get(key);
			entries?.delete(entry);
			if (!entries?.size) row.dependents.delete(key);
		}
		if (!row.row && !row.first) rows.delete(entry.plan.rowKey);
		entry.launch = void 0;
		for (const job of entry.jobs) if (job) pool.cancel(job);
		entry.jobs.length = 0;
	}
	function index(map, entry) {
		const column = columnOf(entry.plan);
		for (const dependency of entry.plan.snapshot.values.keys()) {
			if (dependency === column) continue;
			let entries = map.get(dependency);
			if (!entries) map.set(dependency, entries = /* @__PURE__ */ new Set());
			entries.add(entry);
		}
	}
	function insert(entry, column) {
		let row = rows.get(entry.plan.rowKey);
		if (!row) rows.set(entry.plan.rowKey, row = {});
		if (column === void 0) row.row = entry;
		else if (!row.first) row.first = entry;
		else (row.cells ??= /* @__PURE__ */ new Map()).set(column, entry);
		if (row.dependents) index(row.dependents, entry);
		else if ((row.cells?.size ?? 0) >= 3) {
			row.dependents = /* @__PURE__ */ new Map();
			for (const current of rowEntries(row)) index(row.dependents, current);
		}
		retained += entry.plan.size;
		pending++;
	}
	function start(entry, index, signal) {
		return entry.active && entry.current() ? entry.launch?.(index, signal) : void 0;
	}
	function complete(entry, index, value, failed) {
		if (!entry.active) return;
		if (!entry.current()) {
			remove(entry);
			return;
		}
		const captured = entry.plan;
		let feedback;
		try {
			feedback = failed ? [validationFailure(captured.target)] : validationFeedback(value, captured.target, captured.rowKey, hasColumn);
		} catch {
			feedback = [validationFailure(captured.target)];
		}
		if (!entry.active || !entry.current()) return;
		const characters = feedback.reduce((sum, issue) => sum + issue.code.length + issue.message.length, 0);
		if (feedbackCharacters + characters <= feedbackBudget) {
			entry.feedbackCharacters += characters;
			feedbackCharacters += characters;
		} else {
			feedback = entry.truncated ? empty$1 : [validationFailure(captured.target)];
			entry.truncated = true;
		}
		if (feedback.length) if (entry.issues.length) entry.issues = Object.freeze([...entry.issues, ...feedback]);
		else {
			invalid++;
			entry.issues = feedback;
		}
		entry.jobs[index] = void 0;
		if (!--entry.pending) {
			pending--;
			entry.launch = void 0;
			entry.jobs.length = 0;
		}
		notify(captured);
	}
	function apply(plan, current) {
		const column = columnOf(plan);
		const row = rows.get(plan.rowKey);
		const previous = column === void 0 ? row?.row : cellFor(row, column);
		if (previous && samePlan(previous.plan, plan)) {
			previous.current = current;
			return previous;
		}
		if (previous) remove(previous);
		if (!current()) return void 0;
		const capacity = () => editingIssue(plan.target, "validation-capacity", "Validation capacity was reached. Revert some changes and try again.", "validator");
		if (retained + plan.size > snapshotBudget) return capacity();
		const { launch, ...captured } = plan;
		const entry = {
			plan: captured,
			current,
			active: true,
			pending: plan.rules.length,
			issues: empty$1,
			feedbackCharacters: 0,
			launch,
			jobs: new Array(plan.rules.length)
		};
		insert(entry, column);
		for (let index = 0; index < plan.rules.length; index++) {
			const job = pool.enqueue(entry, index, start, complete);
			if (!job) {
				remove(entry);
				return capacity();
			}
			entry.jobs[index] = job;
		}
		return entry;
	}
	return {
		apply,
		pending: () => pending > 0,
		invalid: () => invalid > 0,
		has: (rowKey, columnKey) => {
			const row = rows.get(rowKey);
			return !!(columnKey === void 0 ? row?.row : cellFor(row, columnKey));
		},
		view(address) {
			const row = rows.get(address.rowKey);
			const cell = cellFor(row, address.columnKey);
			const rowRules = row?.row;
			const cellCurrent = cell?.current() ? cell : void 0;
			const rowCurrent = rowRules?.current() ? rowRules : void 0;
			const result = [...cellCurrent?.issues ?? empty$1, ...rowCurrent?.issues ?? empty$1];
			return {
				checked: !!(cellCurrent || rowCurrent),
				pending: !!(cellCurrent?.pending || rowCurrent?.pending),
				issues: result.length ? Object.freeze(result) : empty$1
			};
		},
		invalidate(address, emptyRow = false) {
			const row = rows.get(address.rowKey);
			if (!row) return false;
			const cell = cellFor(row, address.columnKey);
			const dependents = row.dependents ? Array.from(row.dependents.get(address.columnKey) ?? []) : Array.from(rowEntries(row)).filter((entry) => entry.plan.snapshot.values.has(address.columnKey));
			const rowRules = row.row;
			if (cell) remove(cell);
			for (const entry of dependents) remove(entry);
			if (emptyRow && rowRules) remove(rowRules);
			return !!(cell || dependents.length || emptyRow && rowRules);
		},
		clearCell(address, includeRow) {
			const row = rows.get(address.rowKey);
			const cell = cellFor(row, address.columnKey);
			const rowRules = row?.row;
			if (cell) remove(cell);
			if (includeRow && rowRules) remove(rowRules);
		},
		clearRow(rowKey) {
			const row = rows.get(rowKey)?.row;
			if (row) remove(row);
		},
		clear() {
			for (const row of rows.values()) for (const entry of Array.from(rowEntries(row))) remove(entry);
		}
	};
}
//#endregion
//#region ../grid-core/dist/features/editing/validationPool.js
var liveLimit = 8;
var queuedLimit = 2e4;
/** One pool per grid. Retired jobs keep their live slot until the callback settles. */
function createGridValidationPool() {
	const queued = /* @__PURE__ */ new Set();
	let live = 0;
	let scheduled = false;
	function schedule() {
		if (scheduled || live >= liveLimit || queued.size === 0) return;
		scheduled = true;
		queueMicrotask(drain);
	}
	function settle(job, result, failed) {
		live--;
		const complete = job.complete;
		const target = job.target;
		job.complete = void 0;
		job.target = void 0;
		job.abort = void 0;
		try {
			complete?.(target, job.index, result, failed);
		} catch {} finally {
			schedule();
		}
	}
	function drain() {
		scheduled = false;
		while (live < liveLimit && queued.size) {
			const job = queued.values().next().value;
			queued.delete(job);
			const start = job.start;
			job.start = void 0;
			const abort = job.abort = new AbortController();
			live++;
			try {
				Promise.resolve(start(job.target, job.index, abort.signal)).then((value) => settle(job, value, false), (error) => settle(job, error, true));
			} catch (error) {
				settle(job, error, true);
			}
		}
	}
	return {
		enqueue(target, index, start, complete) {
			if (queued.size >= queuedLimit) return void 0;
			const job = {
				target,
				index,
				start,
				complete
			};
			queued.add(job);
			schedule();
			return job;
		},
		cancel(job) {
			queued.delete(job);
			job.target = void 0;
			job.start = void 0;
			job.complete = void 0;
			const abort = job.abort;
			job.abort = void 0;
			abort?.abort();
		},
		counts: () => ({
			live,
			queued: queued.size
		})
	};
}
//#endregion
//#region ../grid-core/dist/features/editing/controller.js
var empty = Object.freeze([]);
var unavailable = Object.freeze({ status: "unavailable" });
var idle = Object.freeze({
	mode: "inline",
	batchOpen: false,
	active: null,
	phase: "idle",
	dirtyCellCount: 0,
	dirtyRowCount: 0,
	issues: empty,
	recovery: empty
});
var defaultClock = {
	set: (task, delay) => setTimeout(task, delay),
	clear: (timer) => clearTimeout(timer)
};
var recoveryCapacity = 32;
var batchCapacity = 1e4;
var dispatchDeadline = 3e4;
var publicationDeadline = 1e4;
var nextGeneration = 0;
function sameEditAddress(a, b) {
	return a.rowKey === b.rowKey && a.columnKey === b.columnKey;
}
function readValue(column, row, key) {
	return column.read ? column.read(row) : Reflect.get(row, key);
}
function compatible(a, b) {
	return !!b && a.kind === b.kind && a.revision === b.revision && ("nullable" in a ? a.nullable === true : false) === ("nullable" in b ? b.nullable === true : false);
}
function sameList(a = empty, b = empty) {
	return a === b || a.length === b.length && a.every((value, index) => Object.is(value, b[index]));
}
function sameRowRules(a, b) {
	return a?.project === b?.project && sameList(a?.columns, b?.columns) && sameList(a?.sync, b?.sync) && sameList(a?.async, b?.async);
}
function captureOptions(options) {
	const { mode, scopeKey, rowVersion, rowValidators, onCommit, onReconcile, allowIdempotentRetry } = options;
	return {
		mode,
		scopeKey,
		rowVersion,
		onCommit,
		onReconcile,
		allowIdempotentRetry,
		rowValidators: rowValidators && {
			project: rowValidators.project,
			columns: rowValidators.columns?.slice(),
			sync: rowValidators.sync?.slice(),
			async: rowValidators.async?.slice()
		}
	};
}
function createEditingController(host, options, clock = defaultClock) {
	options = captureOptions(options);
	const generation = ++nextGeneration;
	const guarded = /* @__PURE__ */ new Map();
	const retained = /* @__PURE__ */ new Map();
	const remote = host.external ? createRemoteDependencies() : void 0;
	const dependencyRevision = host.dependencyRevision ?? ((key) => host.column(key)?.revision);
	const descriptors = /* @__PURE__ */ new WeakSet();
	let active = null;
	let batch;
	let mode = options.mode;
	let transaction;
	let retry;
	let live = true;
	let locked = false;
	let allowPublication = false;
	let validating = false;
	let revision = 0;
	let sequence = 0;
	let guardedCells = 0;
	let lastCheckedSchema = host.schema?.();
	let validationGeneration = 0;
	let validation;
	let validationGuard;
	const transact = (fallback, work) => {
		if (!live || locked || host.blocked?.()) return fallback;
		locked = true;
		try {
			return work();
		} finally {
			locked = false;
		}
	};
	const emit = (event) => {
		if (live) host.notify(event);
	};
	const signalChange = (type = "change", address = active?.address) => emit({
		type,
		address,
		state: getState()
	});
	const current = (tx) => live && (tx === transaction || retained.get(tx.request.transactionId) === tx);
	const draft = (address) => batch?.rows.get(address.rowKey)?.get(address.columnKey);
	const hasColumn = (key) => host.hasColumn?.(key) ?? host.column(key) !== void 0;
	const noValidation = Object.freeze({
		checked: false,
		pending: false,
		issues: empty
	});
	const cellValidation = (address) => validation?.view(address) ?? noValidation;
	function combinedIssues(address, immediate) {
		const async = cellValidation(address).issues;
		return !async.length ? immediate : !immediate.length ? async : Object.freeze([...immediate, ...async]);
	}
	function scheduleValidation(plans, unchanged) {
		if (!plans.length) return noValidation;
		if (!validation) validation = createAsyncValidation(host.validationPool?.() ?? createGridValidationPool(), hasColumn, (plan) => transact(void 0, () => emit({
			type: "validation",
			address: plan.target.kind === "cell" ? plan.target.address : void 0,
			state: getState()
		})));
		const generation = validationGeneration;
		const schema = host.schema?.();
		if (validationGuard?.generation !== generation || validationGuard.schema !== schema) validationGuard = {
			generation,
			schema,
			current: () => live && generation === validationGeneration && schema === host.schema?.()
		};
		const valid = validationGuard.current;
		const issues = [];
		let pending = false;
		for (const plan of plans) {
			if (!unchanged()) break;
			const entry = validation.apply(plan, valid);
			if (!entry) continue;
			if ("code" in entry) issues.push(entry);
			else {
				pending ||= entry.pending > 0;
				for (const issue of entry.issues) issues.push(issue);
			}
		}
		return {
			checked: true,
			issues: issues.length ? Object.freeze(issues) : empty,
			pending
		};
	}
	function effectiveValue(rowKey, row, columnKey) {
		const staged = batch?.rows.get(rowKey)?.get(columnKey);
		return staged ? staged.proposed : host.read(row, columnKey);
	}
	function setDraft(address, next) {
		if (!batch) return false;
		let row = batch.rows.get(address.rowKey);
		const previous = row?.get(address.columnKey);
		if (previous?.conflict) batch.conflictCount--;
		if (previous?.issues.length) batch.invalidCount--;
		if (next) {
			if (!row) batch.rows.set(address.rowKey, row = /* @__PURE__ */ new Map());
			const indexed = {
				...next,
				index: previous?.index ?? batch.entries.length
			};
			row.set(address.columnKey, indexed);
			batch.entries[indexed.index] = indexed;
			if (next.conflict) batch.conflictCount++;
			if (next.issues.length) batch.invalidCount++;
		} else if (previous && row) {
			row.delete(address.columnKey);
			remote?.delete(address.rowKey, address.columnKey, !row.size);
			if (!row.size) batch.rows.delete(address.rowKey);
			const last = batch.entries.pop();
			if (last !== previous) {
				last.index = previous.index;
				batch.entries[last.index] = last;
			}
			return validation?.invalidate(address, !row.size) ?? false;
		}
		return false;
	}
	function applyRequestedMode() {
		if (!active && !batch && !transaction) mode = options.mode;
	}
	function resolveBatchConflict(address, action) {
		const session = batch;
		const staged = draft(address);
		if (!session || !staged?.conflict || transaction) return false;
		if (action === "discard") setDraft(address);
		else if (action === "rebase") {
			const observed = revision;
			const config = options;
			const schema = host.schema?.();
			try {
				const latest = resolve(staged.address, staged.proposed);
				if (!latest?.eligible || !compatible(staged.column, latest.column)) return false;
				const rowVersion = config.rowVersion?.(latest.row);
				const diverges = !Object.is(staged.proposed, latest.original);
				const rebased = {
					...staged,
					original: latest.original,
					column: latest.column,
					rowVersion,
					conflict: void 0
				};
				const plans = [];
				const unchanged = () => live && batch === session && observed === revision && config === options && schema === host.schema?.();
				const issues = diverges ? checks(rebased, latest.column, staged.proposed, true, plans) : empty;
				if (!unchanged()) return false;
				if (diverges && remote) {
					const validation = captureRemoteValidation(latest.row, latest.column.validators);
					if (!captureRemoteRow(address.rowKey, latest.row, config, () => live && batch === session && observed === revision && config === options && schema === host.schema?.())) return false;
					remote.setCell(address.rowKey, address.columnKey, validation);
				}
				setDraft(address, diverges ? {
					...rebased,
					issues
				} : void 0);
				if (diverges) {
					validation?.invalidate(address);
					if (!unchanged()) return false;
					scheduleValidation(plans, unchanged);
				}
			} catch {
				return false;
			}
		} else return false;
		session.issues = empty;
		if (active && sameEditAddress(active.address, staged.address)) end("cancelled");
		else signalChange("change", staged.address);
		return true;
	}
	function recovery(tx) {
		return Object.freeze({
			transactionId: tx.request.transactionId,
			attemptId: tx.request.attemptId,
			phase: tx.phase === "saving" ? "recovery" : tx.phase,
			outcome: tx.outcome,
			receipt: tx.receipt,
			cause: tx.cause,
			affectedRows: tx.affectedRows,
			reconciling: !!tx.reconciliation
		});
	}
	function status(tx) {
		return tx.phase === "saving" ? {
			status: "saving",
			attemptId: tx.request.attemptId
		} : {
			status: tx.phase,
			recovery: recovery(tx)
		};
	}
	function getState() {
		if (!live || !active && !batch && !retained.size && mode === "inline") return idle;
		const phase = transaction?.phase === "abandoned" ? "recovery" : transaction?.phase;
		const dirty = active?.proposed !== void 0 ? 1 : 0;
		return Object.freeze({
			...idle,
			mode,
			requestedMode: options.mode === mode ? void 0 : options.mode,
			batchOpen: !!batch,
			active: active && Object.freeze({
				address: active.address,
				suspended: active.suspended
			}),
			phase: phase ?? (active?.conflict || batch?.conflictCount ? "conflicted" : active || batch ? "editing" : "idle"),
			dirtyCellCount: batch?.entries.length ?? dirty,
			dirtyRowCount: batch?.rows.size ?? dirty,
			issues: active ? combinedIssues(active.address, active.issues) : batch?.issues ?? empty,
			recovery: Object.freeze([...transaction && transaction.phase !== "saving" ? [recovery(transaction)] : [], ...Array.from(retained.values(), recovery)])
		});
	}
	function change(editor, proposed) {
		const state = cellValidation(editor.address);
		const issues = combinedIssues(editor.address, editor.issues);
		return Object.freeze({
			address: editor.address,
			originalValue: editor.original,
			proposedValue: proposed,
			originalRowVersion: editor.rowVersion,
			validation: issues.length ? "invalid" : state.pending ? "pending" : !state.checked && (editor.column.validators?.async?.length || options.rowValidators?.async?.length) ? "unchecked" : "valid",
			issues,
			conflict: editor.conflict
		});
	}
	function issue(address, code, message, source) {
		return Object.freeze({
			target: Object.freeze({
				kind: "cell",
				address
			}),
			code,
			message,
			source
		});
	}
	function scopedServerIssues(tx, result) {
		const reported = result.issues;
		if (!Array.isArray(reported) || reported.length > 2048) return empty;
		const rows = new Set(tx.affectedRows);
		const issues = [];
		let characters = 0;
		for (const item of reported) {
			const code = item && Object.getOwnPropertyDescriptor(item, "code")?.value;
			const message = item && Object.getOwnPropertyDescriptor(item, "message")?.value;
			const target = item && Object.getOwnPropertyDescriptor(item, "target")?.value;
			if (typeof code !== "string" || !code.trim() || typeof message !== "string" || !message.trim()) continue;
			if ((characters += code.length + message.length) > 65536) return empty;
			if (target?.kind === "cell" && target.address && rows.has(target.address.rowKey) && typeof target.address.columnKey === "string" && hasColumn(target.address.columnKey)) {
				const address = Object.freeze({
					rowKey: target.address.rowKey,
					columnKey: target.address.columnKey
				});
				issues.push(issue(address, code, message, "server"));
			} else if (target?.kind === "row" && rows.has(target.rowKey)) issues.push(editingIssue({
				kind: "row",
				rowKey: target.rowKey
			}, code, message, "server"));
			else if (target?.kind === "batch" && tx.request.mode === "batch") issues.push(editingIssue({ kind: "batch" }, code, message, "server"));
		}
		return issues.length ? Object.freeze(issues) : empty;
	}
	function resolve(address, proposed, column = host.column(address.columnKey)) {
		const row = host.row(address.rowKey);
		if (!column || !row) return void 0;
		const original = readValue(column, row, address.columnKey);
		if (!canEditScalar(column, original)) return void 0;
		const effective = proposed === void 0 ? original : proposed;
		return {
			column,
			row,
			original,
			eligible: typeof column.editable === "function" ? column.editable(Object.freeze({
				row,
				rowKey: address.rowKey,
				address,
				originalValue: original,
				proposedValue: effective,
				getValue: (key) => key === address.columnKey ? effective : effectiveValue(address.rowKey, row, key)
			})) === true : column.editable === true
		};
	}
	function start(address, reason) {
		return transact(false, () => {
			if (active || transaction || mode === "batch" && !batch || guarded.has(address.rowKey) || !host.displayed(address)) return false;
			const stable = Object.freeze({
				rowKey: address.rowKey,
				columnKey: address.columnKey
			});
			let next;
			const observed = revision;
			const schema = host.schema?.();
			const config = options;
			try {
				const staged = draft(stable);
				const value = resolve(stable, staged?.proposed);
				if (!value?.eligible || !value.column.visible) return false;
				next = staged ? {
					...staged,
					raw: staged.proposed,
					suspended: false
				} : {
					address: stable,
					column: value.column,
					original: value.original,
					rowVersion: config.rowVersion?.(value.row),
					raw: value.original,
					suspended: false,
					issues: empty
				};
			} catch {
				return false;
			}
			if (!live || observed !== revision || schema !== host.schema?.() || config !== options) return false;
			active = next;
			emit({
				type: "start",
				address: stable,
				reason
			});
			return live && active === next;
		});
	}
	function setInput(input) {
		transact(void 0, () => {
			if (!active || transaction || active.suspended) return;
			active.raw = input;
			active.proposed = void 0;
			active.issues = empty;
			if (!batch) validation?.clearCell(active.address, true);
			signalChange();
		});
	}
	function end(reason) {
		const editor = active;
		active = null;
		retry = void 0;
		if (editor && !batch) validation?.clearCell(editor.address, true);
		applyRequestedMode();
		if (editor) emit({
			type: "end",
			address: editor.address,
			reason
		});
	}
	function suspendEditor(editor) {
		if (editor.suspended) return false;
		editor.suspended = true;
		emit({
			type: "end",
			address: editor.address,
			reason: "suspended"
		});
		return true;
	}
	function closeBatch(action) {
		batch = void 0;
		remote?.clear();
		validation?.clear();
		end(action === "committed" ? "committed" : "cancelled");
		emit({
			type: "batch",
			action
		});
	}
	function recheck() {
		if (!active) return;
		const editor = active;
		const observed = revision;
		const schema = host.schema?.();
		const config = options;
		const unchanged = () => live && editor === active && observed === revision && schema === host.schema?.() && config === options;
		let reason;
		let value;
		try {
			const column = host.column(editor.address.columnKey);
			const row = host.row(editor.address.rowKey);
			if (!compatible(editor.column, column)) reason = "schema-changed";
			else if (!row && host.external) {
				if (unchanged()) suspendEditor(editor);
				return;
			} else if (!row) reason = "row-missing";
			else if (!transaction) {
				const parsed = parseEditorValue(column, editor.raw);
				const result = resolve(editor.address, parsed.ok ? parsed.value : void 0);
				value = result?.original;
				if (!result) reason = "value-changed";
				else if (!Object.is(value, editor.original)) reason = "value-changed";
				else if (!Object.is(config.rowVersion?.(row), editor.rowVersion)) reason = "version-changed";
				else if (!result.eligible) reason = "ineligible";
			}
			if (!unchanged()) return;
			if (!column?.visible || !host.displayed(editor.address) || reason) suspendEditor(editor);
		} catch {
			reason = "ineligible";
		}
		if (!unchanged()) return;
		if (reason && editor.conflict?.reason !== reason) {
			editor.conflict = Object.freeze({
				address: editor.address,
				reason,
				currentValue: value
			});
			emit({
				type: "conflict",
				state: getState(),
				conflicts: Object.freeze([editor.conflict])
			});
		}
	}
	function captureRemoteValidation(row, rules) {
		if (!rules?.project && !rules?.columns?.length) return void 0;
		try {
			return captureDependencies(rules, row, (key) => {
				if (!(host.hasColumn?.(key) ?? host.column(key) !== void 0)) throw TypeError("Unknown validation dependency");
				return host.read(row, key);
			}, dependencyRevision);
		} catch {
			return;
		}
	}
	function captureRemoteRow(key, row, config, current) {
		if (!remote || !row) return current();
		try {
			const version = config.rowVersion?.(row);
			const validation = captureRemoteValidation(row, config.rowValidators);
			if (!current()) return false;
			remote.setRow(key, config.rowVersion, version, validation);
			return true;
		} catch {
			if (!current()) return false;
			remote.setRow(key, void 0, void 0);
			return true;
		}
	}
	function refreshRemoteDependencies(latest) {
		const session = batch;
		if (!remote || !session) return;
		const schema = host.schema?.();
		const config = options;
		const current = () => live && revision === latest && session === batch && schema === host.schema?.() && config === options;
		for (const [key, cells] of session.rows) {
			const row = host.row(key);
			if (!row) continue;
			if (!captureRemoteRow(key, row, config, current)) return;
			for (const columnKey of cells.keys()) {
				const validation = captureRemoteValidation(row, host.column(columnKey)?.validators);
				if (!current()) return;
				remote.setCell(key, columnKey, validation);
			}
		}
	}
	function inspectDraft(staged, config) {
		const { address } = staged;
		let reason;
		let value;
		try {
			const column = host.column(address.columnKey);
			const row = host.row(address.rowKey);
			if (!compatible(staged.column, column)) reason = "schema-changed";
			else if (row === null && remote) {
				const version = remote.get(address.rowKey);
				if (version && version.versionRule === config.rowVersion && !Object.is(version.version, staged.rowVersion)) reason = "version-changed";
				else if (column.editable === false) reason = "ineligible";
				else return staged.conflict;
			} else if (!row) reason = remote ? "ineligible" : "row-missing";
			else {
				const latest = resolve(address, staged.proposed, column);
				value = latest?.original;
				if (!latest || !Object.is(value, staged.original)) reason = "value-changed";
				else if (!Object.is(config.rowVersion?.(row), staged.rowVersion)) reason = "version-changed";
				else if (!latest.eligible) reason = "ineligible";
				else return staged.conflict?.reason === "ineligible" ? void 0 : staged.conflict;
			}
		} catch {
			reason = "ineligible";
		}
		return Object.freeze({
			address,
			reason,
			currentValue: value
		});
	}
	function reconcileDrafts() {
		if (!batch || transaction) return;
		const session = batch;
		const observed = revision;
		const config = options;
		const schema = host.schema?.();
		const conflicts = [];
		for (const staged of session.entries) {
			const conflict = inspectDraft(staged, config);
			if (!live || batch !== session || observed !== revision || schema !== host.schema?.() || config !== options) return;
			if (conflict?.reason !== staged.conflict?.reason || !Object.is(conflict?.currentValue, staged.conflict?.currentValue)) {
				setDraft(staged.address, {
					...staged,
					conflict
				});
				if (conflict) conflicts.push(conflict);
			}
		}
		if (conflicts.length) emit({
			type: "conflict",
			state: getState(),
			conflicts: Object.freeze(conflicts)
		});
	}
	function rejectBatch(tx, result) {
		const incoming = result;
		const session = batch;
		const issues = scopedServerIssues(tx, result);
		const byDraft = /* @__PURE__ */ new Map();
		for (const reported of issues) {
			const target = reported.target;
			if (target.kind === "batch") continue;
			const row = session.rows.get(target.kind === "cell" ? target.address.rowKey : target.rowKey);
			const staged = (target.kind === "cell" ? row?.get(target.address.columnKey) : void 0) ?? row?.values().next().value;
			if (!staged) continue;
			const entry = byDraft.get(staged);
			if (entry) entry.push(reported);
			else byDraft.set(staged, [reported]);
		}
		const conflicts = /* @__PURE__ */ new Set();
		for (const reported of Array.isArray(incoming.conflicts) ? incoming.conflicts : empty) {
			const staged = reported?.address && draft(reported.address);
			if (staged) conflicts.add(staged);
		}
		if (!current(tx) || batch !== session) return empty;
		for (const staged of session.entries) {
			const messages = byDraft.get(staged);
			if (messages || conflicts.has(staged)) {
				const conflict = conflicts.has(staged) ? Object.freeze({
					address: staged.address,
					reason: "server-conflict"
				}) : staged.conflict;
				setDraft(staged.address, {
					...staged,
					issues: messages ? Object.freeze(messages) : staged.issues,
					conflict
				});
			}
		}
		const routed = issues.length ? issues : Object.freeze([editingIssue({ kind: "batch" }, "rejected", "The application rejected this batch.", "server")]);
		session.issues = Object.freeze(routed.filter((item) => item.target.kind === "batch"));
		return routed;
	}
	function disarm(tx) {
		if (tx.timer !== void 0) clock.clear(tx.timer);
		tx.timer = void 0;
	}
	function notifyRecovery(tx) {
		if (!current(tx)) return;
		emit({
			type: "recovery",
			recovery: recovery(tx)
		});
	}
	function finish(tx, result, close) {
		if (!current(tx)) return;
		disarm(tx);
		if (retained.delete(tx.request.transactionId)) {
			for (const key of tx.affectedRows) if (guarded.get(key) === tx) guarded.delete(key);
			guardedCells -= tx.request.changes.length;
		}
		if (transaction === tx) {
			transaction = void 0;
			if (close) if (tx.request.mode === "batch") closeBatch("committed");
			else end("committed");
		}
		tx.settle(result);
		releaseReconciliation(tx, result);
		emit({
			type: "commit",
			result
		});
	}
	function enterRecovery(tx, cause) {
		if (!current(tx)) return;
		if (tx.phase === "recovery" && tx.cause === cause) return;
		disarm(tx);
		if (tx.phase !== "abandoned") tx.phase = "recovery";
		tx.cause = cause;
		tx.settle(status(tx));
		notifyRecovery(tx);
	}
	function verify(tx) {
		if (!current(tx) || tx.phase === "saving") return;
		if (tx.phase !== "abandoned" && tx.request.changes.some(({ address }, index) => !compatible(tx.columns[index], host.column(address.columnKey)))) {
			tx.freshAfter = revision;
			enterRecovery(tx, "schema-changed");
			return;
		}
		const evidence = tx.evidence;
		const freshTag = !!evidence?.tagged && evidence.revision > tx.freshAfter;
		if (tx.phase === "abandoned" || tx.outcome === "rejected") {
			if (tx.outcome !== "indeterminate" && freshTag && evidence.sourceKnown && (!evidence.absent || tx.outcome !== "accepted" || tx.receipt)) {
				const reopen = tx === transaction && tx.outcome === "rejected";
				if (reopen && active) active.issues = empty;
				finish(tx, {
					status: "reconciled",
					attemptId: tx.request.attemptId
				}, false);
				if (reopen) {
					recheck();
					reconcileDrafts();
				}
			}
			return;
		}
		if (tx.outcome !== "accepted") return;
		if (evidence?.cause) {
			enterRecovery(tx, evidence.cause);
			return;
		}
		if (!freshTag) return;
		if (evidence.values && tx.receipt?.canonical.every(({ value }, index) => {
			const adopted = evidence.values[index];
			return adopted === void 0 && host.external || Object.is(adopted, value);
		})) finish(tx, {
			status: "committed",
			attemptId: tx.request.attemptId
		}, true);
		else enterRecovery(tx, "publication-mismatch");
	}
	function captureReceipt(tx, canonical) {
		if (!Array.isArray(canonical) || canonical.length !== tx.request.changes.length) return void 0;
		const positions = /* @__PURE__ */ new Map();
		tx.request.changes.forEach(({ address }, index) => {
			const row = positions.get(address.rowKey);
			if (row === void 0) positions.set(address.rowKey, index);
			else if (typeof row === "number") positions.set(address.rowKey, new Map([[tx.request.changes[row].address.columnKey, row], [address.columnKey, index]]));
			else row.set(address.columnKey, index);
		});
		const captured = new Array(canonical.length);
		for (const entry of canonical) {
			const address = entry && Object.getOwnPropertyDescriptor(entry, "address")?.value;
			const value = entry && Object.getOwnPropertyDescriptor(entry, "value");
			const row = address && positions.get(address.rowKey);
			const index = typeof row === "number" ? row : row?.get(address.columnKey);
			if (typeof index !== "number" || tx.request.changes[index].address.columnKey !== address.columnKey || captured[index] || !value || !("value" in value) || !canEditScalar(tx.columns[index], value.value)) return void 0;
			captured[index] = Object.freeze({
				address: tx.request.changes[index].address,
				value: value.value
			});
		}
		return Object.freeze({
			status: "accepted",
			canonical: Object.freeze(captured)
		});
	}
	function outcome(tx, result, recovered = false) {
		if (!current(tx)) return;
		try {
			const candidate = result;
			const candidateStatus = candidate?.status;
			if (tx.partial) {
				if (recovered && tx.phase === "abandoned" && candidateStatus === "partial-reconciled") {
					tx.outcome = "partial-reconciled";
					verify(tx);
				}
				return;
			}
			if (candidateStatus === "accepted") {
				const receipt = captureReceipt(tx, candidate.canonical);
				if (!current(tx)) return;
				if (host.external) tx.outcome = "accepted";
				if (!receipt) {
					enterRecovery(tx, "invalid-receipt");
					return;
				}
				tx.outcome = "accepted";
				tx.receipt = receipt;
				if (tx.phase !== "abandoned") tx.phase = "awaiting-publication";
				if (!recovered) tx.timer = clock.set(() => transact(void 0, () => enterRecovery(tx, "publication-delayed")), publicationDeadline);
				verify(tx);
				if (current(tx) && tx.phase === "awaiting-publication") if (recovered) enterRecovery(tx, "publication-delayed");
				else {
					tx.settle(status(tx));
					notifyRecovery(tx);
				}
				return;
			}
			if (candidateStatus === "rejected" && tx.outcome !== "accepted") {
				if (recovered) {
					tx.outcome = "rejected";
					verify(tx);
					return;
				}
				const submitted = tx.request.changes[0];
				const evidence = tx.evidence;
				if (evidence?.tagged && evidence.values && tx.request.changes.some((item, index) => {
					const adopted = evidence.values[index];
					return adopted !== void 0 && !Object.is(adopted, item.originalValue);
				})) {
					enterRecovery(tx, "unconfirmed");
					return;
				}
				if (tx.request.mode === "batch") {
					const issues = rejectBatch(tx, result);
					finish(tx, {
						status: "rejected",
						attemptId: tx.request.attemptId,
						issues
					}, false);
					reconcileDrafts();
					return;
				}
				const reported = scopedServerIssues(tx, result);
				const issues = reported.length ? reported : Object.freeze([issue(submitted.address, "rejected", "The application rejected this edit.", "server")]);
				const conflicts = result.conflicts;
				const matching = Array.isArray(conflicts) && conflicts.some((conflict) => conflict?.address && sameEditAddress(conflict.address, submitted.address));
				if (active) {
					active.issues = issues;
					if (matching) active.conflict = Object.freeze({
						address: submitted.address,
						reason: "server-conflict"
					});
				}
				retry = {
					id: tx.request.transactionId,
					proposed: submitted.proposedValue
				};
				finish(tx, {
					status: "rejected",
					attemptId: tx.request.attemptId,
					issues
				}, false);
				recheck();
				return;
			}
			if (!recovered || tx.outcome === "indeterminate") {
				const causes = [
					"transport",
					"partial-application",
					"timeout",
					"unconfirmed"
				];
				if (candidate?.reason === "partial-application") tx.partial = true;
				enterRecovery(tx, candidate?.reason && causes.includes(candidate.reason) ? candidate.reason : "unconfirmed");
			}
		} catch {
			enterRecovery(tx, "invalid-receipt");
		}
	}
	function commit() {
		return transact(Promise.resolve(transaction ? status(transaction) : unavailable), () => {
			if (transaction) return Promise.resolve(status(transaction));
			if (batch) return Promise.resolve(stage());
			const editor = active;
			if (!editor || !host.displayed(editor.address) || !host.column(editor.address.columnKey)?.visible || retained.size >= recoveryCapacity || guardedCells >= batchCapacity) return Promise.resolve(unavailable);
			const observed = revision;
			const schema = host.schema?.();
			const config = options;
			const unchanged = () => live && editor === active && observed === revision && schema === host.schema?.() && config === options;
			recheck();
			if (!unchanged()) return Promise.resolve(unavailable);
			if (editor.conflict) return Promise.resolve({
				status: "conflict",
				issues: editor.issues,
				conflicts: [editor.conflict]
			});
			const column = host.column(editor.address.columnKey);
			const parsed = parseEditorValue(column, editor.raw);
			if (!unchanged()) return Promise.resolve(unavailable);
			if (!parsed.ok) return Promise.resolve(invalid(editor, [issue(editor.address, parsed.code, parsed.message, "parse")]));
			const proposed = parsed.value;
			const plans = [];
			const issues = checks(editor, column, proposed, true, plans);
			if (!unchanged()) return Promise.resolve(unavailable);
			if (issues.length) {
				validation?.clearCell(editor.address, true);
				if (!unchanged()) return Promise.resolve(unavailable);
				return Promise.resolve(invalid(editor, issues, proposed));
			}
			if (Object.is(proposed, editor.original)) {
				end("cancelled");
				return Promise.resolve({ status: "no-changes" });
			}
			editor.proposed = proposed;
			editor.issues = empty;
			const async = scheduleValidation(plans, unchanged);
			if (!unchanged()) return Promise.resolve(unavailable);
			if (async.pending || async.issues.length) {
				if (async.issues.some((item) => item.code === "validation-capacity")) editor.issues = async.issues;
				signalChange("validation");
				return Promise.resolve({
					status: async.issues.length ? "invalid" : "validation-pending",
					issues: async.issues,
					conflicts: empty
				});
			}
			return dispatch([change(editor, proposed)], [column], [editor.address.rowKey], config, () => !!host.displayed(editor.address) && !!host.column(editor.address.columnKey)?.visible && unchanged(), retry && Object.is(retry.proposed, proposed) ? retry.id : void 0);
		});
	}
	function dispatch(changes, columns, affectedRows, config, admissible, logicalId, previous) {
		const abort = new AbortController();
		const attemptId = `edit-${generation}-${++sequence}`;
		const token = Object.freeze({
			transactionId: logicalId ?? attemptId,
			attemptId
		});
		const request = Object.freeze({
			...token,
			publicationToken: token,
			mode,
			scopeKey: config.scopeKey,
			changes: Object.freeze(changes),
			signal: abort.signal
		});
		let settle;
		const promise = new Promise((resolve) => {
			settle = resolve;
		});
		const tx = {
			request,
			options: config,
			columns,
			affectedRows: Object.freeze(affectedRows),
			abort,
			settle,
			freshAfter: -1,
			phase: "saving",
			outcome: "indeterminate"
		};
		transaction = tx;
		signalChange();
		if (previous && current(tx) && admissible()) previous.abort.abort();
		if (!current(tx) || !admissible()) {
			if (current(tx)) transaction = previous;
			abort.abort();
			settle({
				status: "superseded",
				attemptId
			});
			signalChange();
			return promise;
		}
		invoke(tx);
		return promise;
	}
	function invoke(tx) {
		tx.timer = clock.set(() => transact(void 0, () => {
			if (!current(tx) || tx.phase !== "saving") return;
			enterRecovery(tx, "timeout");
			tx.abort.abort();
		}), dispatchDeadline);
		let receipt;
		allowPublication = true;
		try {
			receipt = tx.options.onCommit(tx.request);
		} catch {
			receipt = {
				status: "indeterminate",
				reason: "transport"
			};
		} finally {
			allowPublication = false;
		}
		const received = (result) => transact(void 0, () => {
			if (!current(tx) || tx.phase !== "saving") return;
			disarm(tx);
			outcome(tx, result);
		});
		Promise.resolve(receipt).then(received, () => received({
			status: "indeterminate",
			reason: "transport"
		}));
	}
	function checks(editor, column, proposed, includeRow = true, plans) {
		const observed = revision;
		const schema = host.schema?.();
		const config = options;
		const row = host.row(editor.address.rowKey);
		const parsed = parseEditorValue(column, proposed);
		if (!parsed.ok) return Object.freeze([issue(editor.address, parsed.code, parsed.message, "rule")]);
		const unloaded = row === null && !!remote;
		const cached = unloaded ? remote?.get(editor.address.rowKey) : void 0;
		if (unloaded && (column.editable !== true || config.rowVersion && cached?.versionRule !== config.rowVersion)) return Object.freeze([issue(editor.address, "dependency-unavailable", "Load this row again before saving its changes.", "rule")]);
		validating = true;
		try {
			return validateEdit({
				editor: column,
				address: editor.address,
				original: editor.original,
				proposed,
				row,
				rules: column.rules,
				cell: column.validators,
				rowRules: includeRow ? config.rowValidators : void 0,
				hasColumn,
				read: (key) => effectiveValue(editor.address.rowKey, row, key),
				readStaged: unloaded ? (key) => batch?.rows.get(editor.address.rowKey)?.get(key)?.proposed : void 0,
				retained: unloaded ? (rules, target) => {
					const dependencies = target.kind === "cell" ? cached?.cells.get(editor.address.columnKey) : cached?.validation;
					return dependencies && matchesDependencies(rules, dependencies, dependencyRevision) ? dependencies : void 0;
				} : void 0,
				prepare: plans && (column.validators?.async?.length || includeRow && config.rowValidators?.async?.length) ? (plan) => plans.push(plan) : void 0,
				current: () => live && observed === revision && schema === host.schema?.() && config === options
			});
		} finally {
			validating = false;
		}
	}
	function stage() {
		const editor = active;
		const session = batch;
		if (!editor || !session) return unavailable;
		const { address } = editor;
		const column = host.column(address.columnKey);
		if (!column?.visible || !host.displayed(address)) return unavailable;
		const config = options;
		const observed = revision;
		const schema = host.schema?.();
		const unchanged = () => live && batch === session && active === editor && revision === observed && host.schema?.() === schema && options === config;
		recheck();
		if (!unchanged()) return unavailable;
		if (editor.conflict) return {
			status: "conflict",
			issues: editor.issues,
			conflicts: [editor.conflict]
		};
		const parsed = parseEditorValue(column, editor.raw);
		if (!parsed.ok) return invalid(editor, [issue(address, parsed.code, parsed.message, "parse")]);
		const proposed = parsed.value;
		const prior = draft(address);
		const diverges = !Object.is(proposed, editor.original);
		if (diverges && !prior && session.entries.length >= batchCapacity) return invalid(editor, [issue(address, "batch-limit", "Save or revert changes before adding more cells.", "rule")]);
		const plans = [];
		const issues = diverges ? checks(editor, column, proposed, true, plans) : empty;
		if (!unchanged()) return unavailable;
		let invalidated = false;
		if (diverges) {
			if (remote) {
				const row = host.row(address.rowKey);
				const validation = captureRemoteValidation(row, column.validators);
				if (!unchanged() || !captureRemoteRow(address.rowKey, row, config, unchanged)) return unavailable;
				remote.setCell(address.rowKey, address.columnKey, validation);
			}
			setDraft(address, {
				address,
				original: editor.original,
				column,
				proposed,
				rowVersion: editor.rowVersion,
				issues
			});
			if (!prior || !Object.is(prior.proposed, proposed)) invalidated = validation?.invalidate(address) ?? false;
			if (issues.length) validation?.clearCell(address, true);
			if (!unchanged()) return unavailable;
			const async = scheduleValidation(plans, unchanged);
			if (!unchanged()) return unavailable;
			const capacityIssues = async.issues.filter((item) => item.code === "validation-capacity");
			if (capacityIssues.length) setDraft(address, {
				address,
				original: editor.original,
				column,
				proposed,
				rowVersion: editor.rowVersion,
				issues: Object.freeze(capacityIssues)
			});
		} else invalidated = setDraft(address);
		session.issues = empty;
		end("staged");
		if (invalidated) emit({
			type: "validation",
			state: getState()
		});
		return { status: diverges || prior ? "staged" : "no-changes" };
	}
	function commitBatch() {
		const fallback = transaction ? status(transaction) : unavailable;
		return transact(Promise.resolve(fallback), () => {
			if (transaction) return Promise.resolve(status(transaction));
			const session = batch;
			if (!session) return Promise.resolve(unavailable);
			if (active) {
				const result = stage();
				if (result.status !== "staged" && result.status !== "no-changes") return Promise.resolve(result);
			}
			if (!live || batch !== session) return Promise.resolve(unavailable);
			if (!session.entries.length) {
				closeBatch("committed");
				return Promise.resolve({ status: "no-changes" });
			}
			if (retained.size >= recoveryCapacity || guardedCells + session.entries.length > batchCapacity) {
				const issues = Object.freeze([editingIssue({ kind: "batch" }, "recovery-limit", "Reconcile a previous save before saving this batch.", "rule")]);
				session.issues = issues;
				signalChange("validation");
				return Promise.resolve({
					status: "invalid",
					issues,
					conflicts: empty
				});
			}
			const config = options;
			const observed = revision;
			const schema = host.schema?.();
			const unchanged = () => live && batch === session && revision === observed && host.schema?.() === schema && options === config;
			const changes = [];
			const columns = [];
			const issues = [];
			const conflicts = [];
			const plans = [];
			for (const cells of session.rows.values()) {
				let checkRow = true;
				for (const staged of cells.values()) {
					const conflict = inspectDraft(staged, config);
					if (!unchanged()) return Promise.resolve(unavailable);
					if (conflict) {
						conflicts.push(conflict);
						setDraft(staged.address, {
							...staged,
							conflict
						});
						continue;
					}
					const column = host.column(staged.address.columnKey);
					const messages = checks(staged, column, staged.proposed, checkRow, plans);
					if (!unchanged()) return Promise.resolve(unavailable);
					let checked = staged;
					if (messages !== staged.issues || staged.conflict) {
						checked = {
							...staged,
							issues: messages,
							conflict: void 0
						};
						setDraft(staged.address, checked);
					}
					for (const message of messages) issues.push(message);
					changes.push(change(checked, checked.proposed));
					columns.push(column);
					checkRow = false;
				}
			}
			if (conflicts.length) {
				const frozen = Object.freeze(conflicts);
				emit({
					type: "conflict",
					state: getState(),
					conflicts: frozen
				});
				return Promise.resolve({
					status: "conflict",
					issues: Object.freeze(issues),
					conflicts: frozen
				});
			}
			if (issues.length) {
				signalChange("validation");
				return Promise.resolve({
					status: "invalid",
					issues: Object.freeze(issues),
					conflicts: empty
				});
			}
			const async = scheduleValidation(plans, unchanged);
			if (!unchanged()) return Promise.resolve(unavailable);
			if (async.issues.length || async.pending) {
				session.issues = async.issues.filter((item) => item.target.kind === "batch" || item.code === "validation-capacity");
				signalChange("validation");
				return Promise.resolve({
					status: async.issues.length ? "invalid" : "validation-pending",
					issues: async.issues,
					conflicts: empty
				});
			}
			session.issues = empty;
			return dispatch(changes, columns, [...session.rows.keys()], config, unchanged);
		});
	}
	function invalid(editor, issues, proposed) {
		editor.proposed = Object.is(editor.original, proposed) ? void 0 : proposed;
		editor.issues = Object.freeze([...issues]);
		signalChange("validation");
		return {
			status: "invalid",
			issues: editor.issues,
			conflicts: empty
		};
	}
	function revalidate() {
		const editor = active;
		if (validating || !editor || transaction || editor.conflict || !editor.issues.some((issue) => issue.source === "parse" || issue.source === "rule" || issue.source === "validator")) return;
		const column = host.column(editor.address.columnKey);
		if (!column) return;
		const observed = revision;
		const schema = host.schema?.();
		const config = options;
		const parsed = parseEditorValue(column, editor.raw);
		const result = parsed.ok ? checks(editor, column, parsed.value) : [editingIssue({
			kind: "cell",
			address: editor.address
		}, parsed.code, parsed.message, "parse")];
		if (!live || editor !== active || observed !== revision || schema !== host.schema?.() || config !== options) return;
		editor.issues = Object.freeze([...result]);
		signalChange("validation");
	}
	function refreshValidation() {
		if (!validation || transaction || validating || !live) return;
		const observed = revision;
		const config = options;
		const schema = host.schema?.();
		const session = batch;
		const unchanged = () => live && observed === revision && config === options && schema === host.schema?.() && session === batch;
		const plans = [];
		let refreshed = false;
		function check(staged, proposed, includeRow) {
			if (!validation.has(staged.address.rowKey, staged.address.columnKey) && !(includeRow && validation.has(staged.address.rowKey))) return;
			refreshed = true;
			const column = host.column(staged.address.columnKey);
			const before = plans.length;
			const issues = column && !staged.conflict ? checks(staged, column, proposed, includeRow, plans) : empty;
			if (!unchanged()) return;
			const newPlans = plans.slice(before);
			if (!newPlans.some((plan) => plan.target.kind === "cell")) validation.clearCell(staged.address, false);
			if (includeRow && !newPlans.some((plan) => plan.target.kind === "row")) validation.clearRow(staged.address.rowKey);
			if (!unchanged()) return;
			if (session && draft(staged.address)) setDraft(staged.address, {
				...staged,
				proposed,
				issues
			});
			else if (active === staged) active.issues = issues;
		}
		if (session) for (const row of session.rows.values()) {
			let includeRow = true;
			for (const staged of row.values()) {
				check(staged, staged.proposed, includeRow);
				if (!unchanged()) return;
				includeRow = false;
			}
		}
		else if (active?.proposed !== void 0) check(active, active.proposed, true);
		if (!refreshed || !unchanged()) return;
		scheduleValidation(plans, unchanged);
		if (unchanged()) signalChange("validation");
	}
	function find(publication) {
		if (transaction?.request.publicationToken === publication.token) return transaction;
		const tx = retained.get(publication.token?.transactionId);
		return tx?.request.publicationToken === publication.token ? tx : void 0;
	}
	function publish(publication) {
		const applicable = host.external ? publication?.kind === "external" && !!publication.state : publication?.kind === "local" && Array.isArray(publication.data);
		if (!live || host.blocked?.() || locked && !allowPublication || !applicable || descriptors.has(publication) || !find(publication)) return false;
		descriptors.add(publication);
		if (locked) {
			allowPublication = false;
			try {
				return host.adopt(publication);
			} catch {
				return false;
			} finally {
				allowPublication = true;
			}
		}
		return transact(false, () => {
			try {
				return host.adopt(publication);
			} catch {
				return false;
			}
		});
	}
	function adopted(publication, authoritative = true) {
		if (!live) return;
		const before = locked;
		locked = true;
		try {
			const latest = ++revision;
			if (!authoritative) {
				if (transaction) transaction.evidence = void 0;
				for (const tx of retained.values()) tx.evidence = void 0;
				if (active) suspendEditor(active);
				return;
			}
			validationGeneration++;
			const tagged = publication && find(publication);
			const transactions = transaction ? [transaction, ...retained.values()] : retained.values();
			for (const tx of transactions) {
				if (!current(tx) || latest !== revision) return;
				const evidence = {
					tagged: tagged === tx,
					revision: latest,
					sourceKnown: true
				};
				try {
					const values = evidence.tagged ? new Array(tx.request.changes.length) : void 0;
					for (let index = 0; index < tx.request.changes.length; index++) {
						const { address } = tx.request.changes[index];
						const row = host.row(address.rowKey);
						if (row === void 0) evidence.sourceKnown = false;
						if (!compatible(tx.columns[index], host.column(address.columnKey))) evidence.cause = "schema-changed";
						else if (row === null && host.external) evidence.absent = true;
						else if (!row) evidence.cause ??= host.external ? "publication-mismatch" : "row-missing";
						else if (values) {
							const value = readValue(tx.columns[index], row, address.columnKey);
							if (isEditScalar(value)) values[index] = value;
							else evidence.cause ??= "publication-mismatch";
						}
						if (!current(tx) || latest !== revision) return;
					}
					if (!evidence.cause) evidence.values = values;
				} catch {
					evidence.cause = "publication-mismatch";
				}
				if (!current(tx) || latest !== revision) return;
				tx.evidence = evidence;
				verify(tx);
			}
			if (latest === revision) {
				refreshRemoteDependencies(latest);
				if (latest !== revision || !live) return;
				recheck();
				revalidate();
				reconcileDrafts();
				refreshValidation();
			}
		} finally {
			locked = before;
		}
	}
	function releaseReconciliation(tx, result) {
		const reconcile = tx.reconciliation;
		if (!reconcile) return;
		tx.reconciliation = void 0;
		clock.clear(reconcile.timer);
		reconcile.settle(result);
	}
	function canRetry(transactionId) {
		const tx = transaction;
		return !!(live && tx && tx.request.transactionId === transactionId && tx.phase === "recovery" && tx.outcome === "indeterminate" && !tx.partial && !tx.reconciliation && tx.options.allowIdempotentRetry && tx.request.changes.every(({ address }, index) => compatible(tx.columns[index], host.column(address.columnKey))));
	}
	function recover(command) {
		return transact(Promise.resolve(unavailable), () => {
			const tx = transaction?.request.transactionId === command.transactionId ? transaction : retained.get(command.transactionId);
			if (!tx) return Promise.resolve(unavailable);
			if (tx.phase === "saving") return Promise.resolve(status(tx));
			if (command.action === "retry") {
				if (!canRetry(command.transactionId)) return Promise.resolve(status(tx));
				const observed = revision;
				const schema = host.schema?.();
				return dispatch(tx.request.changes, tx.columns, tx.affectedRows, tx.options, () => live && observed === revision && schema === host.schema?.() && !host.blocked?.(), tx.request.transactionId, tx);
			}
			if (command.action === "abandon") {
				if (tx.phase === "abandoned") return Promise.resolve(status(tx));
				const reconciliation = tx.reconciliation;
				releaseReconciliation(tx, {
					status: "superseded",
					attemptId: tx.request.attemptId
				});
				disarm(tx);
				tx.phase = "abandoned";
				tx.freshAfter = revision;
				retained.set(tx.request.transactionId, tx);
				for (const key of tx.affectedRows) guarded.set(key, tx);
				guardedCells += tx.request.changes.length;
				transaction = void 0;
				const result = status(tx);
				if (tx.request.mode === "batch") closeBatch("discarded");
				else end("cancelled");
				reconciliation?.abort.abort();
				emit({
					type: "abandon",
					recovery: recovery(tx),
					changes: tx.request.changes
				});
				return Promise.resolve(result);
			}
			if (command.action !== "reconcile" || !tx.options.onReconcile || tx.reconciliation) return Promise.resolve(status(tx));
			if (tx.outcome !== "accepted") tx.freshAfter = revision;
			const abort = new AbortController();
			let settle;
			const promise = new Promise((resolve) => {
				settle = resolve;
			});
			const deadline = () => transact(void 0, () => {
				if (!current(tx) || tx.reconciliation?.abort !== abort) return;
				clock.clear(tx.reconciliation.timer);
				tx.reconciliation = void 0;
				const alreadyFailed = tx.phase === "recovery" && tx.cause === "reload-failed";
				enterRecovery(tx, "reload-failed");
				if (alreadyFailed) notifyRecovery(tx);
				abort.abort();
				settle(status(tx));
			});
			tx.reconciliation = {
				abort,
				settle,
				timer: clock.set(deadline, dispatchDeadline)
			};
			notifyRecovery(tx);
			if (!current(tx)) return promise;
			const complete = (result, failed = false) => transact(void 0, () => {
				if (!current(tx) || tx.reconciliation?.abort !== abort) return;
				if (failed) enterRecovery(tx, "reload-failed");
				else if (result !== void 0) outcome(tx, result, true);
				else verify(tx);
				if (!current(tx)) return;
				releaseReconciliation(tx, status(tx));
				notifyRecovery(tx);
			});
			allowPublication = true;
			try {
				Promise.resolve(tx.options.onReconcile({
					...tx.request,
					signal: abort.signal,
					recovery: recovery(tx)
				})).then(complete, () => complete(void 0, true));
			} catch {
				queueMicrotask(() => complete(void 0, true));
			} finally {
				allowPublication = false;
			}
			return promise;
		});
	}
	return {
		getState,
		start,
		beginEdit: (address) => start(address, "api"),
		canStart: (address, column) => transact(false, () => {
			if (guarded.has(address.rowKey)) return false;
			try {
				const target = resolve(address, draft(address)?.proposed, column);
				return !!target?.column.visible && target.eligible;
			} catch {
				return false;
			}
		}),
		setInput,
		present: () => live ? active : null,
		draft,
		canRetry,
		cellValidation,
		validationPending: () => validation?.pending() ?? false,
		validationInvalid: () => !!(batch?.invalidCount || validation?.invalid()),
		reviewChanges: (offset, limit) => batch?.entries.slice(offset, offset + limit).map((staged) => change(staged, staged.proposed)) ?? empty,
		configure(next) {
			const previousRules = options.rowValidators;
			if (!Object.is(options.scopeKey, next.scopeKey)) {
				this.dispose();
				return;
			}
			const rulesChanged = !sameRowRules(previousRules, next.rowValidators);
			if (next.mode === options.mode && !rulesChanged && options.rowVersion === next.rowVersion && options.onCommit === next.onCommit && options.onReconcile === next.onReconcile && options.allowIdempotentRetry === next.allowIdempotentRetry) return;
			options = captureOptions(next);
			if (rulesChanged) validationGeneration++;
			applyRequestedMode();
			this.recheck();
			if (rulesChanged) {
				if (locked && validation) queueMicrotask(() => transact(void 0, refreshValidation));
				transact(void 0, () => {
					revalidate();
					refreshValidation();
				});
			}
			if (batch && !locked) signalChange();
		},
		recheck() {
			transact(void 0, () => {
				recheck();
				if (transaction) verify(transaction);
				else if (lastCheckedSchema !== host.schema?.()) {
					lastCheckedSchema = host.schema?.();
					validationGeneration++;
					reconcileDrafts();
					refreshValidation();
				}
			});
		},
		adopted,
		publish,
		recover,
		commitEdit: commit,
		commitBatch,
		beginBatch: () => transact(false, () => {
			if (mode !== "batch" || batch || active || transaction) return false;
			batch = {
				rows: /* @__PURE__ */ new Map(),
				entries: [],
				issues: empty,
				conflictCount: 0,
				invalidCount: 0
			};
			emit({
				type: "batch",
				action: "opened"
			});
			return live && !!batch;
		}),
		discardBatch: () => transact(false, () => {
			if (!batch || transaction) return false;
			closeBatch("discarded");
			return true;
		}),
		resumeEdit: () => transact(false, () => {
			if (!active?.suspended || transaction && transaction.phase !== "saving" || !host.displayed(active.address)) return false;
			if (!host.column(active.address.columnKey)?.visible || active.conflict) return false;
			active.suspended = false;
			signalChange();
			return live;
		}),
		suspend: () => transact(false, () => !!active && suspendEditor(active)),
		cancelEdit: () => transact(false, () => {
			if (!active || transaction) return false;
			end("cancelled");
			return true;
		}),
		getPendingChanges: () => batch ? Object.freeze(batch.entries.map((staged) => change(staged, staged.proposed))) : active?.proposed === void 0 ? empty : Object.freeze([change(active, active.proposed)]),
		revertChange: (address) => transact(false, () => {
			if (batch) {
				if (transaction || !draft(address)) return false;
				const invalidated = setDraft(address);
				batch.issues = empty;
				if (active && sameEditAddress(active.address, address)) end("cancelled");
				else signalChange("change", address);
				if (invalidated) emit({
					type: "validation",
					state: getState()
				});
				return true;
			}
			if (!active || transaction || !sameEditAddress(address, active.address)) return false;
			end("cancelled");
			return true;
		}),
		resolveConflict: (address, action) => transact(false, () => {
			if (batch && draft(address)) return resolveBatchConflict(address, action);
			if (!active?.conflict || transaction || !sameEditAddress(address, active.address)) return false;
			if (action === "discard") {
				end("cancelled");
				return true;
			}
			if (action !== "rebase") return false;
			const editor = active;
			const observed = revision;
			try {
				const latest = resolve(editor.address, editor.raw);
				if (!latest?.eligible || !compatible(editor.column, latest.column)) return false;
				const version = options.rowVersion?.(latest.row);
				if (!live || active !== editor || observed !== revision) return false;
				editor.original = latest.original;
				editor.rowVersion = version;
				editor.conflict = void 0;
				editor.issues = empty;
				retry = void 0;
				signalChange();
				return true;
			} catch {
				return false;
			}
		}),
		dispose() {
			if (!live) return;
			live = false;
			active = null;
			batch = void 0;
			validation?.clear();
			remote?.clear();
			const transactions = transaction ? [transaction, ...retained.values()] : [...retained.values()];
			transaction = void 0;
			guarded.clear();
			retained.clear();
			for (const tx of transactions) {
				disarm(tx);
				const result = {
					status: "superseded",
					attemptId: tx.request.attemptId
				};
				const reconciliation = tx.reconciliation;
				releaseReconciliation(tx, result);
				tx.settle(result);
				tx.abort.abort();
				reconciliation?.abort.abort();
			}
		}
	};
}
//#endregion
//#region ../grid-renderer/dist/utils/math.js
function clamp(value, min, max) {
	return Math.min(Math.max(value, min), max);
}
function sumSizes(sizes, startIndex, endIndex) {
	let total = 0;
	for (let index = startIndex; index < endIndex; index += 1) total += Math.max(1, sizes[index] ?? 0);
	return total;
}
//#endregion
//#region ../grid-renderer/dist/virtualization/createVirtualizer.js
function createVirtualizer({ rowHeight, viewportHeight, overscan = 4 }) {
	let state = {
		rowHeight,
		viewportHeight,
		overscan,
		scrollTop: 0
	};
	return {
		setOptions(next) {
			state = {
				...state,
				...next
			};
		},
		setScrollTop(scrollTop) {
			state.scrollTop = scrollTop;
		},
		setScrollOffset(scrollTop) {
			state.scrollTop = scrollTop;
		},
		getState(count) {
			const safeCount = Math.max(0, count);
			const safeRowHeight = Math.max(1, state.rowHeight);
			const safeViewportHeight = Math.max(0, state.viewportHeight);
			const safeOverscan = Math.max(0, state.overscan);
			const visibleCount = Math.max(1, Math.ceil(safeViewportHeight / safeRowHeight));
			const maxStartIndex = Math.max(0, safeCount - visibleCount);
			const baseStartIndex = clamp(Math.floor(state.scrollTop / safeRowHeight), 0, maxStartIndex);
			const startIndex = clamp(baseStartIndex - safeOverscan, 0, safeCount);
			const endIndex = clamp(baseStartIndex + visibleCount + safeOverscan, startIndex, safeCount);
			const offsetTop = startIndex * safeRowHeight;
			const totalHeight = safeCount * safeRowHeight;
			const visibleSize = (endIndex - startIndex) * safeRowHeight;
			return {
				startIndex,
				endIndex,
				offsetTop,
				bottomPadding: Math.max(0, totalHeight - endIndex * safeRowHeight),
				totalHeight,
				totalSize: totalHeight,
				visibleCount,
				visibleSize
			};
		}
	};
}
//#endregion
//#region ../grid-renderer/dist/virtualization/createVariableVirtualizer.js
function createVariableVirtualizer({ sizes, viewportSize, overscan = 2 }) {
	let state = {
		sizes,
		viewportSize,
		overscan,
		scrollOffset: 0
	};
	return {
		setOptions(next) {
			state = {
				...state,
				...next
			};
		},
		setScrollOffset(scrollOffset) {
			state.scrollOffset = scrollOffset;
		},
		getState() {
			const sizes = state.sizes.map((size) => Math.max(1, size));
			const count = sizes.length;
			const totalSize = sumSizes(sizes, 0, count);
			const safeViewportSize = Math.max(0, state.viewportSize);
			const safeOverscan = Math.max(0, state.overscan);
			const safeScrollOffset = clamp(state.scrollOffset, 0, totalSize);
			let baseStartIndex = 0;
			let baseStartOffset = 0;
			while (baseStartIndex < count && baseStartOffset + sizes[baseStartIndex] <= safeScrollOffset) {
				baseStartOffset += sizes[baseStartIndex];
				baseStartIndex += 1;
			}
			let visibleEndIndex = baseStartIndex;
			let visibleEndOffset = baseStartOffset;
			while (visibleEndIndex < count && visibleEndOffset < safeScrollOffset + safeViewportSize) {
				visibleEndOffset += sizes[visibleEndIndex];
				visibleEndIndex += 1;
			}
			const startIndex = clamp(baseStartIndex - safeOverscan, 0, count);
			const endIndex = clamp(visibleEndIndex + safeOverscan, startIndex, count);
			const leftPadding = sumSizes(sizes, 0, startIndex);
			const visibleSize = sumSizes(sizes, startIndex, endIndex);
			const rightPadding = Math.max(0, totalSize - leftPadding - visibleSize);
			return {
				startIndex,
				endIndex,
				leftPadding,
				rightPadding,
				offsetTop: leftPadding,
				bottomPadding: rightPadding,
				totalSize,
				visibleSize
			};
		}
	};
}
//#endregion
//#region ../grid-renderer/dist/viewport/scrollMapping.js
function mapDisplayScrollOffset({ displayScrollOffset, previousDisplayScrollOffset, displaySize, totalSize, viewportSize }) {
	const availableDisplaySize = Math.max(0, displaySize - viewportSize);
	const availableVirtualSize = Math.max(0, totalSize - viewportSize);
	if (totalSize > 0 && availableDisplaySize > 0 && availableVirtualSize > 0) {
		const desiredScrollOffset = displayScrollOffset / availableDisplaySize * availableVirtualSize;
		let scrollOffset = clamp(Number.isFinite(desiredScrollOffset) ? desiredScrollOffset : 0, 0, availableVirtualSize);
		if (displayScrollOffset >= previousDisplayScrollOffset && displayScrollOffset >= Math.max(0, availableDisplaySize - 1)) scrollOffset = availableVirtualSize;
		return {
			availableDisplaySize,
			availableVirtualSize,
			scrollOffset
		};
	}
	return {
		availableDisplaySize,
		availableVirtualSize,
		scrollOffset: clamp(displayScrollOffset, 0, availableVirtualSize)
	};
}
function calculateDisplayLayout({ totalSize, displaySize, virtualOffsetTop, visibleSize, bottomPadding }) {
	const displayScale = totalSize > 0 ? displaySize / totalSize : 1;
	return {
		displayScale,
		displayOffsetTop: Math.min(virtualOffsetTop * displayScale, Math.max(0, displaySize - visibleSize)),
		displayBottomPadding: bottomPadding * displayScale
	};
}
//#endregion
//#region ../grid-web/dist/editing/builtInEditor.js
var booleanOptions = [
	{
		value: null,
		label: "No value"
	},
	{
		value: true,
		label: "Checked"
	},
	{
		value: false,
		label: "Unchecked"
	}
];
function picker(document, options, initial) {
	const element = document.createElement("select");
	let choices = [];
	let previous;
	function populate(next, raw) {
		if (previous !== next) {
			previous = next;
			choices = next.filter((entry) => typeof entry?.label === "string" && isEditScalar(entry.value));
			const unavailable = document.createElement("option");
			unavailable.disabled = true;
			unavailable.value = "unavailable";
			unavailable.textContent = "Current value unavailable";
			element.replaceChildren(unavailable);
			for (const [index, choice] of choices.entries()) {
				const option = document.createElement("option");
				option.value = String(index);
				option.textContent = choice.label;
				element.append(option);
			}
		}
		const index = choices.findIndex((choice) => Object.is(choice.value, raw));
		const nextValue = index < 0 ? "unavailable" : String(index);
		if (element.value !== nextValue) element.value = nextValue;
	}
	populate(options, initial);
	return {
		element,
		read: () => choices[Number(element.value)]?.value,
		setBusy: (busy) => {
			element.setAttribute("aria-disabled", String(busy));
		},
		update: (editor, raw) => populate(editor.kind === "select" ? editor.options : booleanOptions, raw)
	};
}
function createBuiltInControl(document, editor, raw) {
	if (editor.kind === "select") return picker(document, editor.options, raw);
	if (editor.kind === "checkbox" && editor.nullable) return picker(document, booleanOptions, raw);
	const element = document.createElement("input");
	element.autocomplete = "off";
	if (editor.kind === "checkbox") {
		element.type = "checkbox";
		element.checked = raw === true;
		return {
			element,
			read: () => element.checked,
			setBusy: (busy) => {
				element.setAttribute("aria-disabled", String(busy));
			},
			update: () => {}
		};
	}
	element.type = "text";
	if (editor.kind === "number") element.inputMode = "decimal";
	if (editor.kind === "date") element.placeholder = "YYYY-MM-DD";
	element.value = raw === null || raw === void 0 ? "" : String(raw);
	return {
		element,
		read: () => element.value,
		setBusy: (busy) => {
			element.readOnly = busy;
		},
		update: () => {}
	};
}
//#endregion
//#region ../grid-web/dist/editing/inlineHost.js
var editingStyles;
var getEditingStyles = () => editingStyles ??= i$6`
    .cell.editing-cell { position: relative; }
    .cell.editing-cell > :not(.inline-editor) { visibility: hidden; }
    .inline-editor {
      position: absolute;
      inset: 1px;
      z-index: 1;
      display: flex;
      align-items: center;
      background: var(--litgrid-color-surface);
      color: var(--litgrid-color-text);
    }
    .inline-editor input, .inline-editor select {
      box-sizing: border-box;
      width: 100%;
      height: 100%;
      min-width: 0;
      padding-inline: 0.4em;
      font: inherit;
      color: inherit;
      background: inherit;
      border: 2px solid var(--litgrid-color-accent);
      border-radius: 2px;
    }
    .inline-editor [aria-invalid="true"] { border-style: dashed; }
    .inline-editor input[type="checkbox"] { width: min(1.25em, 100%); height: min(1.25em, 100%); margin-inline-start: .4em; }
    .inline-edit-preview { padding-inline: 12px; }
    .batch-edit-indicator {
      position: absolute;
      overflow: hidden;
      clip-path: inset(50%);
      width: 1px;
      height: 1px;
    }
    .batch-edit-summary { padding: .4em; }
    .batch-edit-summary ol { margin-block: .4em; }
    .inline-editing-actions {
      display: flex;
      flex-wrap: wrap;
      gap: .4em;
      align-items: center;
      padding: .4em;
      color: var(--litgrid-color-text);
      background: var(--litgrid-color-surface);
    }
`;
var cellSelector = ".cell[role=\"gridcell\"]";
var focusSelector = "button, input, select, textarea, a[href], summary, [tabindex], [contenteditable=\"true\"]";
var isFocusable = (element) => element.tabIndex >= 0 && !element.matches(":disabled") && !element.closest("[inert]") && element.getClientRects().length > 0 && getComputedStyle(element).visibility === "visible";
function createInlineHost(surface, host, options) {
	const { element } = surface;
	const listeners = new AbortController();
	let editor;
	let preview;
	let batchPreviews;
	let batchSummary;
	let actions;
	let removeStyles;
	let issueCells;
	let focusIntent;
	let seeking = false;
	let deferredCell;
	let needsFocus = false;
	let live = true;
	let internalFocus = false;
	let epoch = 0;
	function ensureStyles() {
		if (removeStyles) return;
		const root = surface.root();
		const styles = getEditingStyles();
		const sheet = styles.styleSheet;
		if (sheet) {
			root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
			removeStyles = () => {
				root.adoptedStyleSheets = root.adoptedStyleSheets.filter((item) => item !== sheet);
			};
			return;
		}
		const style = element.ownerDocument.createElement("style");
		style.setAttribute("data-litgrid-editor", "");
		style.textContent = styles.cssText;
		const nonce = globalThis.litNonce;
		if (nonce !== void 0) style.nonce = nonce;
		root.append(style);
		removeStyles = () => style.remove();
	}
	function focus(target) {
		internalFocus = true;
		try {
			target?.focus({ preventScroll: true });
		} finally {
			internalFocus = false;
		}
	}
	function removeEditor() {
		if (!editor) return;
		const previous = editor;
		editor = void 0;
		previous.cell.classList.remove("editing-cell");
		previous.listeners.abort();
		previous.container.remove();
	}
	function removePreview() {
		if (!preview) return;
		const previous = preview;
		preview = void 0;
		D(A, previous.container);
		previous.cell.classList.remove("editing-cell");
		previous.container.remove();
	}
	function removeBatchPreview(cell) {
		const previous = batchPreviews?.get(cell);
		if (!previous) return;
		batchPreviews.delete(cell);
		D(A, previous.container);
		previous.container.remove();
		previous.indicator.remove();
		if (editor?.cell !== cell) cell.classList.remove("editing-cell");
	}
	function showBatchPreview(cell, address) {
		let previous = batchPreviews?.get(cell);
		if (previous && (previous.container.parentNode !== cell || previous.indicator.parentNode !== cell)) {
			removeBatchPreview(cell);
			previous = void 0;
		}
		const staged = controller.draft(address);
		if (!staged || editor?.cell === cell) {
			removeBatchPreview(cell);
			return;
		}
		const source = surface.previewSource(address);
		if (!source) {
			removeBatchPreview(cell);
			return;
		}
		const doc = element.ownerDocument;
		const container = previous?.container ?? doc.createElement("span");
		const indicator = previous?.indicator ?? doc.createElement("span");
		if (!previous) {
			ensureStyles();
			container.className = "inline-editor inline-edit-preview";
			indicator.className = "inline-editor batch-edit-indicator";
			cell.prepend(container, indicator);
			cell.classList.add("editing-cell");
		}
		const same = previous && sameEditAddress(previous.address, address) && Object.is(previous.value, staged.proposed) && previous.source.row === source.row && previous.source.rowIndex === source.rowIndex && previous.source.render === source.render && previous.source.adoption === source.adoption && previous.source.rowEpoch === source.rowEpoch;
		const async = controller.cellValidation(address);
		const marker = [
			"Unsaved change",
			staged.conflict && "Conflict",
			async.pending && "Validation pending",
			...staged.issues.map((issue) => issue.message),
			...async.issues.map((issue) => issue.message)
		].filter(Boolean).join(". ");
		if (indicator.textContent !== marker) indicator.textContent = marker;
		if (async.pending) container.setAttribute("aria-busy", "true");
		else container.removeAttribute("aria-busy");
		if (same) return;
		const entry = {
			address,
			container,
			indicator,
			value: staged.proposed,
			source
		};
		batchPreviews ??= /* @__PURE__ */ new Map();
		batchPreviews.set(cell, entry);
		const content = source.render ? source.render(staged.proposed, source.row, source.rowIndex) : surface.formatPreview(staged.proposed);
		if (live && batchPreviews?.get(cell) === entry && container.parentNode === cell) D(content, container);
	}
	function syncBatchPreviews(address, afterRender = false) {
		const state = controller.getState();
		if (!state.batchOpen || !state.dirtyCellCount) {
			for (const cell of batchPreviews?.keys() ?? []) removeBatchPreview(cell);
			batchPreviews = void 0;
			return;
		}
		if (!afterRender && surface.pending()) return;
		if (address) {
			const cell = surface.cell(address);
			if (cell) showBatchPreview(cell, address);
			return;
		}
		for (const cell of batchPreviews?.keys() ?? []) if (!cell.isConnected || !surface.root().contains(cell)) removeBatchPreview(cell);
		for (const cell of surface.mountedCells()) {
			const key = surface.address(cell);
			if (key) showBatchPreview(cell, key);
			else removeBatchPreview(cell);
		}
	}
	function editorKey(event) {
		if (!editor || event.target !== editor.input) return;
		event.stopPropagation();
		if (event.defaultPrevented || event.isComposing || editor.composing || event.keyCode === 229) return;
		if (editor.busy) {
			if (event.key !== "Tab") event.preventDefault();
			return;
		}
		if (editor.input instanceof HTMLSelectElement && (event.key === "Enter" || event.key === "Escape") && !event.ctrlKey && !event.metaKey) return;
		if (event.key === "Escape" || editor.input instanceof HTMLSelectElement && event.key === "Delete" && (event.ctrlKey || event.metaKey)) {
			event.preventDefault();
			const { address } = editor;
			if (controller.cancelEdit()) focus(surface.cell(address) ?? surface.viewport());
		} else if (event.key === "Enter" || event.key === "Tab") {
			event.preventDefault();
			commit(event.key === "Enter" ? 0 : event.shiftKey ? -1 : 1);
		}
	}
	function mount(cell, state) {
		ensureStyles();
		removePreview();
		removeEditor();
		removeBatchPreview(cell);
		const container = element.ownerDocument.createElement("span");
		container.className = "inline-editor";
		const control = createBuiltInControl(element.ownerDocument, host.column(state.address.columnKey) ?? state.column, state.raw);
		const input = control.element;
		input.setAttribute("aria-label", surface.label(state.address));
		if (input instanceof HTMLSelectElement) input.setAttribute("aria-keyshortcuts", "Control+Enter Meta+Enter Control+Delete Meta+Delete");
		const mounted = {
			cell,
			container,
			input,
			control,
			address: state.address,
			composing: false,
			busy: false,
			listeners: new AbortController()
		};
		editor = mounted;
		const signal = mounted.listeners.signal;
		input.addEventListener(input instanceof HTMLSelectElement ? "change" : "input", () => {
			if (editor === mounted) controller.setInput(control.read());
		}, { signal });
		input.addEventListener("pointerdown", (event) => {
			event.stopPropagation();
			if (input.getAttribute("aria-disabled") === "true") event.preventDefault();
		}, { signal });
		input.addEventListener("mousedown", (event) => event.stopPropagation(), { signal });
		input.addEventListener("click", (event) => {
			event.stopPropagation();
			if (input.getAttribute("aria-disabled") === "true") event.preventDefault();
		}, { signal });
		input.addEventListener("keydown", (event) => {
			if (event instanceof KeyboardEvent) editorKey(event);
		}, { signal });
		input.addEventListener("compositionstart", () => {
			mounted.composing = true;
		}, { signal });
		input.addEventListener("compositionend", () => {
			mounted.composing = false;
		}, { signal });
		container.append(input);
		cell.classList.add("editing-cell");
		cell.prepend(container);
	}
	const summaryPageSize = 25;
	function refreshBatchSummary() {
		const state = controller.getState();
		if (!state.batchOpen) {
			const owned = batchSummary?.panel.contains(surface.root().activeElement);
			batchSummary?.panel.remove();
			batchSummary = void 0;
			if (owned) focus(surface.viewport());
			return;
		}
		const doc = element.ownerDocument;
		const button = (label, callback) => {
			const control = doc.createElement("button");
			control.type = "button";
			control.textContent = label;
			control.onclick = callback;
			return control;
		};
		if (!batchSummary) {
			ensureStyles();
			const panel = doc.createElement("section");
			panel.className = "batch-edit-summary";
			panel.setAttribute("aria-label", "Batch editing");
			const status = doc.createElement("div");
			status.setAttribute("role", "status");
			const details = doc.createElement("details");
			const title = doc.createElement("summary");
			const list = doc.createElement("ol");
			const save = button("Save batch", () => {
				controller.commitBatch();
			});
			const discard = button("Discard batch", () => {
				controller.discardBatch();
			});
			const previous = button("Previous changes", () => {
				batchSummary.offset -= summaryPageSize;
				refreshBatchSummary();
			});
			const next = button("Next changes", () => {
				batchSummary.offset += summaryPageSize;
				refreshBatchSummary();
			});
			details.append(title, list, previous, next);
			details.addEventListener("toggle", refreshBatchSummary, { signal: listeners.signal });
			panel.append(status, details, save, discard);
			surface.root().append(panel);
			batchSummary = {
				panel,
				status,
				details,
				title,
				list,
				save,
				discard,
				previous,
				next,
				offset: 0
			};
		}
		const summary = batchSummary;
		const count = state.dirtyCellCount;
		const description = `Review changes (${count} ${count === 1 ? "cell" : "cells"}, ${state.dirtyRowCount} ${state.dirtyRowCount === 1 ? "row" : "rows"})`;
		if (summary.title.textContent !== description) summary.title.textContent = description;
		const pending = [
			"saving",
			"awaiting-publication",
			"recovery"
		].includes(state.phase);
		const message = state.issues.map((issue) => issue.message).join(" ") || (pending ? "Batch save in progress." : controller.validationPending() ? "Validating changes." : controller.validationInvalid() ? "Some changes need attention. Review changes for details." : "");
		if (summary.status.textContent !== message) summary.status.textContent = message;
		summary.save.disabled = pending || !state.active && count === 0;
		summary.discard.disabled = pending;
		if (!summary.details.open) return;
		summary.offset = Math.min(summary.offset, Math.max(0, Math.floor((count - 1) / summaryPageSize) * summaryPageSize));
		const page = controller.reviewChanges(summary.offset, summaryPageSize);
		const ownsFocus = summary.list.contains(surface.root().activeElement);
		summary.list.start = summary.offset + 1;
		summary.list.replaceChildren();
		summary.previous.disabled = summary.offset === 0;
		summary.next.disabled = summary.offset + summaryPageSize >= count;
		for (const staged of page) {
			const item = doc.createElement("li");
			const label = surface.label(staged.address);
			item.append(`${label}${surface.displayed(staged.address) ? "" : " (off page)"}: ${surface.formatPreview(staged.proposedValue)}. `);
			if (staged.conflict) item.append(`Conflict: ${staged.conflict.reason}. `);
			if (staged.validation === "pending") item.append("Validation pending. ");
			for (const issue of staged.issues) item.append(`${issue.message} `);
			const revert = button("Revert", () => {
				controller.revertChange(staged.address);
			});
			revert.setAttribute("aria-label", `Revert ${label}`);
			revert.disabled = pending;
			item.append(revert);
			if (staged.conflict) {
				const rebase = button("Rebase", () => {
					controller.resolveConflict(staged.address, "rebase");
				});
				rebase.setAttribute("aria-label", `Rebase ${label}`);
				rebase.disabled = pending;
				item.append(rebase);
			}
			summary.list.append(item);
		}
		if (ownsFocus) focus(summary.list.querySelector("button:not([disabled])") ?? summary.title);
	}
	function refreshActions() {
		const state = controller.getState();
		const open = state.active;
		const validating = !!open && controller.cellValidation(open.address).pending;
		if (!!!(state.issues.length && open || state.recovery.length || controller.present()?.conflict || open?.suspended || validating)) {
			actions?.remove();
			actions = void 0;
			return;
		}
		if (!actions) {
			ensureStyles();
			actions = element.ownerDocument.createElement("div");
			actions.className = "inline-editing-actions";
			actions.setAttribute("role", "group");
			actions.setAttribute("aria-label", "Editing actions");
			surface.root().append(actions);
		}
		const signature = JSON.stringify([
			state.phase,
			open,
			state.issues,
			validating,
			state.recovery.map(({ transactionId, phase, cause, reconciling }) => [
				transactionId,
				phase,
				cause,
				reconciling
			])
		]);
		if (actions.dataset.signature === signature) return;
		actions.dataset.signature = signature;
		const ownsFocus = actions.contains(surface.root().activeElement);
		actions.replaceChildren();
		const description = element.ownerDocument.createElement("span");
		description.id = "litgrid-editing-message";
		description.setAttribute("role", "status");
		description.textContent = state.issues.map((item) => item.message).join(" ") || (validating ? "Validation is pending." : state.phase === "conflicted" ? "The authoritative cell changed." : state.recovery.length ? "This edit needs authoritative confirmation." : "Editing is suspended.");
		actions.append(description);
		const button = (label, handler) => {
			const control = element.ownerDocument.createElement("button");
			control.type = "button";
			control.textContent = label;
			control.onclick = handler;
			actions.append(control);
		};
		if (open && controller.present()?.conflict) button("Rebase edit", () => {
			if (controller.resolveConflict(open.address, "rebase")) resume();
		});
		else if (open?.suspended && !state.recovery.some((item) => item.phase !== "abandoned")) button("Resume editing", () => {
			resume();
		});
		if (open && ["editing", "conflicted"].includes(state.phase)) button("Cancel edit", () => {
			if (controller.cancelEdit()) focus(surface.cell(open.address) ?? surface.viewport());
		});
		for (const pending of state.recovery) {
			button(`Reconcile row ${pending.affectedRows[0]}`, () => {
				controller.recover({
					transactionId: pending.transactionId,
					action: "reconcile"
				});
			});
			if (controller.canRetry(pending.transactionId)) button("Retry save", () => {
				controller.recover({
					transactionId: pending.transactionId,
					action: "retry"
				});
			});
			if (pending.phase !== "abandoned") button("Abandon edit", () => {
				controller.recover({
					transactionId: pending.transactionId,
					action: "abandon"
				});
			});
		}
		if (ownsFocus) focus(actions.querySelector("button"));
	}
	function sync(afterRender = false) {
		if (!live || !element.isConnected) return;
		if (afterRender && deferredCell && deferredCell.epoch === epoch) {
			const target = surface.cell(deferredCell.address);
			if (target) {
				const { address } = deferredCell;
				deferredCell = void 0;
				surface.anchor(address);
				focus(target);
			}
		}
		const state = controller.present();
		const cell = state && surface.cell(state.address);
		if (afterRender && state && !state.suspended && !cell && !needsFocus) {
			controller.suspend();
			return;
		}
		const gridOwned = editor && surface.root().activeElement === editor.input;
		if (!state || state.suspended || !cell || editor && (editor.cell !== cell || editor.container.parentNode !== cell)) removeEditor();
		if (state && cell && !state.suspended && (!surface.pending() || afterRender)) {
			if (!editor) mount(cell, state);
			if (editor) {
				const { phase, issues } = controller.getState();
				editor.control.update(host.column(state.address.columnKey) ?? state.column, state.raw);
				editor.busy = phase !== "editing" && phase !== "conflicted";
				editor.control.setBusy(editor.busy);
				editor.input.setAttribute("aria-invalid", String(!!issues.length));
				if (controller.cellValidation(state.address).pending) editor.input.setAttribute("aria-busy", "true");
				else editor.input.removeAttribute("aria-busy");
				if (issues.length) editor.input.setAttribute("aria-describedby", "litgrid-editing-message");
				else editor.input.removeAttribute("aria-describedby");
				if (needsFocus || gridOwned) {
					if (needsFocus) surface.anchor(state.address);
					needsFocus = false;
					if (!internalFocus && surface.root().activeElement !== editor.input) focus(editor.input);
				}
			}
		} else if ((!surface.pending() || afterRender) && !controller.getState().batchOpen) {
			if (preview && (!cell || preview.cell !== cell || preview.container.parentNode !== cell || state?.proposed === void 0)) removePreview();
			if (state && cell && state.proposed !== void 0) {
				const value = state.proposed;
				const source = surface.previewSource(state.address);
				if (source && (!preview || !Object.is(preview.value, value) || preview.source.row !== source.row || preview.source.rowIndex !== source.rowIndex || preview.source.render !== source.render || preview.source.adoption !== source.adoption || preview.source.rowEpoch !== source.rowEpoch)) {
					const container = preview?.container ?? element.ownerDocument.createElement("span");
					container.className = "inline-editor inline-edit-preview";
					if (!preview) cell.prepend(container);
					cell.classList.add("editing-cell");
					const next = preview = {
						cell,
						container,
						value,
						source
					};
					const content = source.render ? source.render(value, source.row, source.rowIndex) : surface.formatPreview(value);
					if (live && preview === next && container.parentNode === cell) D(content, container);
				}
			}
		}
		let invalid;
		const issues = state ? controller.getState().issues : [];
		if (state && issues.length) {
			invalid = /* @__PURE__ */ new Set();
			if (cell) invalid.add(cell);
			for (const issue of issues) if (issue.target.kind === "cell") {
				const target = surface.cell(issue.target.address);
				if (target) invalid.add(target);
			}
		}
		for (const previous of issueCells ?? []) if (!invalid?.has(previous)) {
			previous.removeAttribute("aria-invalid");
			previous.removeAttribute("aria-describedby");
		}
		for (const target of invalid ?? []) if (!issueCells?.has(target)) {
			target.setAttribute("aria-invalid", "true");
			target.setAttribute("aria-describedby", "litgrid-editing-message");
		}
		issueCells = invalid;
		if (!editor && gridOwned) focus(surface.viewport());
		if (afterRender && (batchSummary || batchPreviews)) syncBatchPreviews(void 0, true);
		if (!afterRender) refreshActions();
	}
	function findTabTarget(direction) {
		const root = surface.root();
		const viewport = surface.viewport();
		const local = Array.from(root.querySelectorAll(focusSelector)).filter((target) => isFocusable(target) && (target === viewport || !viewport?.contains(target)));
		const index = viewport ? local.indexOf(viewport) : -1;
		if (index >= 0 && local[index + direction]) return local[index + direction];
		const outer = element.getRootNode();
		const candidates = Array.from(outer.querySelectorAll(focusSelector)).filter((target) => target !== element && !element.contains(target) && isFocusable(target) && !!(element.compareDocumentPosition(target) & (direction === 1 ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING)));
		return direction === 1 ? candidates[0] : candidates.at(-1);
	}
	async function restore(intent, result) {
		await surface.updated();
		const current = () => live && epoch === intent.epoch && focusIntent === intent;
		if (!current() || intent.restoring) return;
		if (!surface.root().activeElement && !element.matches(":focus-within") && element.ownerDocument.activeElement !== element.ownerDocument.body) return;
		if (result.status === "saving" || result.status === "awaiting-publication" || result.status === "recovery") {
			if (result.status === "recovery" && !editor) focus(actions?.querySelector("button") ?? surface.viewport());
			return;
		}
		if (result.status !== "committed" && result.status !== "no-changes" && result.status !== "staged") {
			focusIntent = void 0;
			if (editor) focus(editor.input);
			else focus(actions?.querySelector("button") ?? surface.viewport());
			return;
		}
		intent.restoring = true;
		const displayed = surface.displayed(intent.address);
		const address = displayed ? intent.direction ? await surface.adjacent(intent.address, intent.direction, current) : intent.address : intent.next;
		if (!current()) return;
		focusIntent = void 0;
		internalFocus = true;
		try {
			if (address && surface.focusCell(address, true)) {
				if (!surface.cell(address)) {
					const deferred = {
						address,
						epoch: intent.epoch
					};
					deferredCell = deferred;
					requestAnimationFrame(() => requestAnimationFrame(() => {
						if (!live || deferredCell !== deferred || epoch !== deferred.epoch) return;
						deferredCell = void 0;
						focus(surface.cell(address) ?? surface.viewport());
					}));
				}
				return;
			}
			if (intent.direction && displayed && address !== null) findTabTarget(intent.direction)?.focus();
			else surface.viewport()?.focus({ preventScroll: true });
		} finally {
			internalFocus = false;
		}
	}
	function notify(event) {
		if (event.type === "start") {
			epoch++;
			focusIntent = void 0;
			deferredCell = void 0;
			needsFocus = true;
			if (!surface.pending()) surface.anchor(event.address);
		}
		if (event.type === "end") needsFocus = false;
		sync();
		if (controller.getState().batchOpen || batchSummary || batchPreviews) {
			if (event.type === "end" || event.type === "start") syncBatchPreviews(event.address);
			else if (event.type === "change" && event.address && !controller.present()) syncBatchPreviews(event.address);
			else if (event.type === "validation") syncBatchPreviews(event.address);
			else if (event.type === "batch" || event.type === "conflict" || event.type === "commit") syncBatchPreviews();
			if (event.type !== "change" || !controller.present()) refreshBatchSummary();
		}
		const intent = focusIntent;
		if (intent && event.type === "commit" && "attemptId" in event.result) {
			if (intent.attempt === event.result.attemptId || !intent.attempt && event.result.status === "committed" && !controller.present()) restore(intent, event.result);
		}
		element.dispatchEvent(new CustomEvent("grid-editing-change", {
			detail: event,
			bubbles: true,
			composed: true
		}));
	}
	const controller = createEditingController({
		...host,
		notify
	}, options);
	function commit(direction = 0) {
		const state = controller.present();
		if (seeking) return Promise.resolve({ status: "unavailable" });
		if (!state || focusIntent && [
			"saving",
			"awaiting-publication",
			"recovery"
		].includes(controller.getState().phase)) return controller.commitEdit();
		const intent = {
			address: state.address,
			direction,
			epoch
		};
		focusIntent = intent;
		const raw = state.raw;
		const current = () => live && controller.present() === state && Object.is(state.raw, raw) && focusIntent === intent && epoch === intent.epoch;
		const dispatch = (next) => {
			if (next === null || !current()) {
				if (focusIntent === intent) focusIntent = void 0;
				return Promise.resolve({ status: "unavailable" });
			}
			intent.next = next;
			return controller.commitEdit().then((result) => {
				if ("recovery" in result) intent.attempt = result.recovery.attemptId;
				if ("attemptId" in result) intent.attempt = result.attemptId;
				restore(intent, result);
				return result;
			});
		};
		if (!direction) return dispatch();
		const next = surface.adjacent(state.address, direction, current);
		if (!(next instanceof Promise)) return dispatch(next);
		seeking = true;
		return next.then((address) => {
			seeking = false;
			return dispatch(address);
		}, () => {
			seeking = false;
			return dispatch(null);
		});
	}
	function start(address, reason) {
		if (!controller.start(address, reason)) return false;
		if (needsFocus) surface.focusCell(address, true);
		return true;
	}
	function resume() {
		const state = controller.present();
		if (!state?.suspended) return false;
		needsFocus = true;
		if (!controller.resumeEdit()) {
			needsFocus = false;
			return false;
		}
		if (needsFocus) surface.focusCell(state.address, true);
		return true;
	}
	function captureCell(event) {
		for (const target of event.composedPath()) {
			if (target === element) break;
			if (target instanceof Element) {
				if (target.matches(cellSelector)) return surface.address(target);
				if (target.matches(focusSelector)) return void 0;
			}
		}
	}
	const signal = listeners.signal;
	element.addEventListener("dblclick", (event) => {
		if (event.defaultPrevented) return;
		const address = captureCell(event);
		if (address && start(address, "double-click")) {
			event.preventDefault();
			event.stopPropagation();
		}
	}, {
		capture: true,
		signal
	});
	element.addEventListener("keydown", (event) => {
		if (event.defaultPrevented || event.isComposing || event.key !== "F2") return;
		const address = captureCell(event) ?? (event.composedPath()[0] === surface.viewport() ? surface.activeAddress() : void 0);
		if (address && start(address, "keyboard")) {
			event.preventDefault();
			event.stopPropagation();
		}
	}, {
		capture: true,
		signal
	});
	const intentChanged = (event) => {
		if (internalFocus || event.composedPath()[0] === editor?.input || actions && event.composedPath().includes(actions) || batchSummary && event.composedPath().includes(batchSummary.panel)) return;
		epoch++;
		focusIntent = void 0;
		deferredCell = void 0;
		if (event.type === "focusin" && editor) controller.suspend();
	};
	element.ownerDocument.addEventListener("focusin", intentChanged, {
		capture: true,
		signal
	});
	element.ownerDocument.addEventListener("pointerdown", intentChanged, {
		capture: true,
		signal
	});
	element.addEventListener("keydown", (event) => {
		if ([
			"Tab",
			"Home",
			"End",
			"PageUp",
			"PageDown",
			"ArrowUp",
			"ArrowDown",
			"ArrowLeft",
			"ArrowRight"
		].includes(event.key)) intentChanged(event);
	}, {
		capture: true,
		signal
	});
	element.addEventListener("focusout", () => queueMicrotask(() => {
		if (live && editor && surface.root().activeElement !== editor.input) controller.suspend();
	}), { signal });
	return {
		api: Object.freeze({
			getState: controller.getState,
			beginEdit: (address) => start(address, "api"),
			resumeEdit: resume,
			cancelEdit: controller.cancelEdit,
			commitEdit: () => commit(),
			publish: controller.publish,
			recover: controller.recover,
			getPendingChanges: controller.getPendingChanges,
			revertChange: controller.revertChange,
			resolveConflict: controller.resolveConflict,
			beginBatch: controller.beginBatch,
			commitBatch: controller.commitBatch,
			discardBatch: controller.discardBatch
		}),
		controller,
		sync,
		dispose() {
			live = false;
			listeners.abort();
			focusIntent = void 0;
			deferredCell = void 0;
			removeEditor();
			removePreview();
			for (const cell of batchPreviews?.keys() ?? []) removeBatchPreview(cell);
			batchPreviews = void 0;
			batchSummary?.panel.remove();
			batchSummary = void 0;
			for (const target of issueCells ?? []) {
				target.removeAttribute("aria-invalid");
				target.removeAttribute("aria-describedby");
			}
			issueCells = void 0;
			actions?.remove();
			actions = void 0;
			removeStyles?.();
			removeStyles = void 0;
			controller.dispose();
		}
	};
}
//#endregion
//#region ../grid-web/dist/alignment/columnAlignment.js
/** Stage validation and detached metadata before the active schema is changed. */
function prepareAlignedColumns(columns) {
	const alignments = /* @__PURE__ */ new Map();
	const keys = /* @__PURE__ */ new Set();
	return {
		columns: columns.map((column) => {
			try {
				if (keys.has(column.key)) throw new TypeError("Duplicate column schema key.");
				keys.add(column.key);
				if ("align" in column) {
					const descriptor = Object.getOwnPropertyDescriptor(column, "align");
					if (!descriptor || !("value" in descriptor)) throw new TypeError("Alignment must be an own data property.");
					if (descriptor.value !== void 0 && ![
						"start",
						"center",
						"end",
						"left",
						"right"
					].includes(descriptor.value)) throw new TypeError("Invalid alignment.");
				}
				const snapshot = { ...column };
				if (snapshot.align) alignments.set(snapshot.key, "cell-align-" + snapshot.align);
				return snapshot;
			} catch (error) {
				const failure = /* @__PURE__ */ new TypeError(`Column ${JSON.stringify(column.key)}: ${error instanceof Error ? error.message : String(error)}`);
				failure.name = "GridColumnAlignmentError";
				throw failure;
			}
		}),
		alignments
	};
}
//#endregion
//#region ../grid-web/dist/theme/darkTheme.js
/**
* Dark semantic color tokens for the Community Edition grid.
* Consumers can override these custom properties on `yc-grid`.
*/
var darkThemeStyles = i$6`
  :host([theme='dark']) {
    --litgrid-color-text: #e2e8f0;
    --litgrid-color-text-strong: #f8fafc;
    --litgrid-color-text-muted: #cbd5e1;
    --litgrid-color-text-subtle: #94a3b8;
    --litgrid-color-text-header: #e2e8f0;
    --litgrid-color-surface: #0f172a;
    --litgrid-color-surface-subtle: #1e293b;
    --litgrid-color-surface-hover: #334155;
    --litgrid-color-row-start: rgba(30, 41, 59, 0.9);
    --litgrid-color-row-end: rgba(15, 23, 42, 0.95);
    --litgrid-color-border: #475569;
    --litgrid-color-border-strong: #64748b;
    --litgrid-color-border-subtle: #334155;
    --litgrid-color-cell-border: #1e293b;
    --litgrid-color-row-border: #334155;
    --litgrid-color-accent: #60a5fa;
    --litgrid-color-accent-soft: #1e3a5f;
    --litgrid-color-accent-selected: #1d4ed8;
    --litgrid-color-accent-text: #dbeafe;
    --litgrid-color-resize-indicator: #94a3b8;
    --litgrid-color-control-hover: rgba(148, 163, 184, 0.2);
    --litgrid-shadow-shell: 0 12px 32px rgba(0, 0, 0, 0.35);
    --litgrid-shadow-menu: 0 12px 24px rgba(0, 0, 0, 0.45);
    --litgrid-shadow-dialog: 0 8px 20px rgba(0, 0, 0, 0.5);
  }
`;
//#endregion
//#region ../grid-web/dist/theme/lightTheme.js
/**
* Default semantic color tokens for the Community Edition grid.
* Consumers can override these custom properties on `yc-grid`.
*/
var lightThemeStyles = i$6`
  :host,
  :host([theme='light']) {
    --litgrid-color-text: #111827;
    --litgrid-color-text-strong: #0f172a;
    --litgrid-color-text-muted: #475569;
    --litgrid-color-text-subtle: #64748b;
    --litgrid-color-text-header: #334155;
    --litgrid-color-surface: #ffffff;
    --litgrid-color-surface-subtle: #f8fafc;
    --litgrid-color-surface-hover: #f1f5f9;
    --litgrid-color-row-start: rgba(249, 250, 251, 0.9);
    --litgrid-color-row-end: rgba(255, 255, 255, 0.95);
    --litgrid-color-border: #cbd5e1;
    --litgrid-color-border-strong: #d1d5db;
    --litgrid-color-border-subtle: #e2e8f0;
    --litgrid-color-cell-border: #eef2f7;
    --litgrid-color-row-border: #e5e7eb;
    --litgrid-color-accent: #2563eb;
    --litgrid-color-accent-soft: #dbeafe;
    --litgrid-color-accent-selected: #bfdbfe;
    --litgrid-color-accent-text: #1e3a8a;
    --litgrid-color-resize-indicator: #94a3b8;
    --litgrid-color-control-hover: rgba(148, 163, 184, 0.15);
    --litgrid-shadow-shell: 0 12px 32px rgba(15, 23, 42, 0.08);
    --litgrid-shadow-menu: 0 12px 24px rgba(15, 23, 42, 0.12);
    --litgrid-shadow-dialog: 0 8px 20px rgba(15, 23, 42, 0.15);
  }
`;
//#endregion
//#region ../grid-web/dist/sizing/columnSizing.js
function normalizeColumnWidth(width) {
	return Math.max(64, width);
}
function resolveColumnWidth(column, resizedWidth) {
	if (resizedWidth) return resizedWidth;
	if (typeof column.width === "number") return column.width;
	if (typeof column.width === "string" && /^\d+px$/.test(column.width)) return Number.parseInt(column.width, 10);
	return 160;
}
//#endregion
//#region ../grid-web/dist/sizing/rowSizing.js
function normalizeRowHeight(height) {
	return Math.max(28, height);
}
//#endregion
//#region ../grid-web/dist/clipboard/serializeSelectedCells.js
function isCellSelection(selection) {
	return selection.mode === "cell" || selection.mode === "multi-cell";
}
function serializeSelectedCells({ selection, rows, columns, getCellValue, formatValue }) {
	if (!isCellSelection(selection) || selection.cells.size === 0) return null;
	const selectedRows = [];
	const selectedColumns = [];
	for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) for (let columnIndex = 0; columnIndex < columns.length; columnIndex += 1) if (selection.cells.has(`${rowIndex}:${columns[columnIndex].key}`)) {
		selectedRows.push(rowIndex);
		selectedColumns.push(columnIndex);
	}
	if (selectedRows.length === 0 || selectedColumns.length === 0) return null;
	const firstRowIndex = Math.min(...selectedRows);
	const lastRowIndex = Math.max(...selectedRows);
	const firstColumnIndex = Math.min(...selectedColumns);
	const lastColumnIndex = Math.max(...selectedColumns);
	return Array.from({ length: lastRowIndex - firstRowIndex + 1 }, (_, rowOffset) => {
		const rowIndex = firstRowIndex + rowOffset;
		const row = rows[rowIndex];
		return Array.from({ length: lastColumnIndex - firstColumnIndex + 1 }, (_, columnOffset) => {
			const column = columns[firstColumnIndex + columnOffset];
			if (!selection.cells.has(`${rowIndex}:${column.key}`)) return "";
			return formatValue(getCellValue(column, row, rowIndex));
		}).join("	");
	}).join("\n");
}
//#endregion
//#region ../grid-web/dist/clipboard/serializeSelectedRows.js
function isRowSelection(selection) {
	return selection.mode === "row" || selection.mode === "multi-row";
}
function serializeSelectedRows({ selection, rows, columns, getCellValue, formatValue }) {
	if (!isRowSelection(selection) || selection.rowIndexes.size === 0) return null;
	const selectedRowIndexes = [...selection.rowIndexes].filter((rowIndex) => Number.isInteger(rowIndex) && rowIndex >= 0 && rowIndex < rows.length).sort((left, right) => left - right);
	if (selectedRowIndexes.length === 0) return null;
	return selectedRowIndexes.map((rowIndex) => {
		const row = rows[rowIndex];
		return columns.map((column) => formatValue(getCellValue(column, row, rowIndex))).join("	");
	}).join("\n");
}
//#endregion
//#region ../grid-web/dist/columnState/columnState.js
function createColumnState(columns, widths, hiddenKeys) {
	return {
		version: 1,
		columns: columns.map((column) => {
			const width = widths.get(column.key);
			return {
				key: column.key,
				...width === void 0 ? {} : { width },
				visible: !hiddenKeys.has(column.key)
			};
		})
	};
}
function resolveColumnState(state, sourceColumns) {
	if (!isGridColumnState(state)) return null;
	const sourceByKey = new Map(sourceColumns.map((column) => [column.key, column]));
	const consumedKeys = /* @__PURE__ */ new Set();
	const columns = [];
	const widths = /* @__PURE__ */ new Map();
	const hiddenKeys = /* @__PURE__ */ new Set();
	for (const entry of state.columns) {
		const column = sourceByKey.get(entry.key);
		if (!column || consumedKeys.has(entry.key)) continue;
		consumedKeys.add(entry.key);
		columns.push(column);
		if (!entry.visible) hiddenKeys.add(entry.key);
		if (typeof entry.width === "number" && Number.isFinite(entry.width)) widths.set(entry.key, normalizeColumnWidth(entry.width));
	}
	for (const column of sourceColumns) {
		if (consumedKeys.has(column.key)) continue;
		columns.push(column);
		if (column.hidden) hiddenKeys.add(column.key);
	}
	return {
		columns,
		widths,
		hiddenKeys
	};
}
function parseColumnState(value) {
	if (!value) return null;
	try {
		const state = JSON.parse(value);
		return isGridColumnState(state) ? state : null;
	} catch {
		return null;
	}
}
function isGridColumnState(value) {
	if (!value || typeof value !== "object") return false;
	const state = value;
	if (state.version !== 1 || !Array.isArray(state.columns)) return false;
	return state.columns.every((column) => {
		if (!column || typeof column !== "object") return false;
		const entry = column;
		return typeof entry.key === "string" && typeof entry.visible === "boolean" && (entry.width === void 0 || typeof entry.width === "number");
	});
}
//#endregion
//#region ../grid-web/dist/components/DataGrid.js
var CELL_CONTROL_SELECTOR = "a[href], area[href], button, input, select, textarea, summary, audio[controls], video[controls], [tabindex], [contenteditable]:not([contenteditable=\"false\"])";
var FILTER_OPERATORS = [
	{
		value: "contains",
		label: "Contains"
	},
	{
		value: "equals",
		label: "Equals"
	},
	{
		value: "startsWith",
		label: "Starts with"
	},
	{
		value: "endsWith",
		label: "Ends with"
	},
	{
		value: "isEmpty",
		label: "Is empty"
	},
	{
		value: "isNotEmpty",
		label: "Is not empty"
	},
	{
		value: "greaterThan",
		label: "Greater than"
	},
	{
		value: "greaterThanOrEqual",
		label: "Greater than or equal"
	},
	{
		value: "lessThan",
		label: "Less than"
	},
	{
		value: "lessThanOrEqual",
		label: "Less than or equal"
	}
];
var DataGrid = class DataGrid extends i$3 {
	static {
		this.nextInstanceId = 0;
	}
	get editing() {
		return this.editingState?.options;
	}
	set editing(next) {
		const state = this.editingState;
		if (next?.mode !== "inline" && next?.mode !== "batch" || typeof next.onCommit !== "function") {
			if (!state?.options) return;
			state.options = void 0;
			if (state.adopting) state.needsData = true;
			this.releaseDisabledEditingState(state);
			this.retireEditing(state);
			return;
		}
		if (!state) this.editingState = {
			options: next,
			needsData: false,
			boundary: 0,
			schema: 0,
			adoption: 0,
			adopting: 0
		};
		else {
			const changedScope = !!state.options && !Object.is(state.options.scopeKey, next.scopeKey);
			state.options = next;
			if (changedScope) {
				state.needsData = true;
				this.retireEditing(state);
			} else this.inlineHost?.controller.configure(next);
		}
		this.getInlineHost();
	}
	getEditing() {
		return this.getInlineHost()?.api ?? null;
	}
	retireEditing(state = this.editingState) {
		const previous = this.inlineHost;
		this.inlineHost = void 0;
		if (state) {
			state.view = void 0;
			state.boundary++;
		}
		previous?.dispose();
	}
	finishEditingAdoption(state) {
		state.adopting--;
		this.releaseDisabledEditingState(state);
	}
	releaseDisabledEditingState(state) {
		if (!state.options && !state.adopting && !state.needsData && this.editingState === state) this.editingState = void 0;
	}
	columnForEdit(key) {
		if (key === this.engine.getConfig().selection.rowKey) return void 0;
		const column = this.sourceColumnForEdit(key);
		if (!column) return void 0;
		const edit = column.edit;
		if (!edit || column.accessor && !edit.read) return void 0;
		return {
			...edit,
			...edit.editor ?? { kind: "text" },
			visible: !this.hiddenColumnKeys.has(key)
		};
	}
	sourceColumnForEdit(key) {
		const editing = this.editingState;
		if (!editing) return void 0;
		if (editing.columns?.schema !== editing.schema) {
			const byKey = /* @__PURE__ */ new Map();
			for (const column of this.sourceColumnDefs) byKey.set(column.key, byKey.has(column.key) ? null : column);
			editing.columns = {
				schema: editing.schema,
				byKey
			};
		}
		return editing.columns.byKey.get(key) ?? void 0;
	}
	editAddress(rowIndex, columnKey) {
		const row = this.engine.getRows()[rowIndex];
		const property = this.engine.getConfig().selection.rowKey;
		if (property === void 0 || columnKey === void 0 || !row || typeof row !== "object") return void 0;
		const rowKey = Reflect.get(row, property);
		if (typeof rowKey !== "string" && typeof rowKey !== "number" || this.engine.getDisplayedRowIndexForKey(rowKey) !== rowIndex) return void 0;
		return {
			rowKey,
			columnKey
		};
	}
	locateEdit(address) {
		const rowIndex = this.engine.getDisplayedRowIndexForKey(address.rowKey);
		const columnIndex = this.getVisibleColumns().findIndex((column) => column.key === address.columnKey);
		return rowIndex === void 0 || columnIndex < 0 ? void 0 : {
			rowIndex,
			columnIndex
		};
	}
	editCellAt(rowIndex, columnIndex) {
		return this.renderRoot?.querySelector(`[role="gridcell"][data-row-index="${rowIndex}"][data-column-index="${columnIndex}"]`) ?? null;
	}
	editCell(address) {
		const rowIndex = this.engine.getDisplayedRowIndexForKey(address.rowKey);
		if (rowIndex === void 0 || rowIndex < this.renderedRowStart || rowIndex >= this.renderedRowEnd) return null;
		const columnIndex = this.getVisibleColumns().findIndex((column) => column.key === address.columnKey);
		if (columnIndex < this.renderedColumnStart || columnIndex >= this.columnVirtualizer.getState().endIndex) return null;
		return this.editCellAt(rowIndex, columnIndex);
	}
	focusEditingCell(address, reveal, focus = true) {
		const position = this.locateEdit(address);
		if (!position) return false;
		const cell = this.editCellAt(position.rowIndex, position.columnIndex);
		const old = this.activeCell;
		if (!cell && !reveal) return false;
		this.activeCell = position;
		if (cell) {
			const previous = old && this.editCellAt(old.rowIndex, old.columnIndex);
			previous?.classList.remove("cell-active");
			if (previous) previous.tabIndex = -1;
			cell.tabIndex = 0;
			cell.classList.add("cell-active");
			this.renderedActiveCellId = cell.id;
			this.viewportElement?.setAttribute("aria-activedescendant", cell.id);
			if (focus) cell.focus({ preventScroll: true });
		} else {
			this.scrollActiveCellIntoView();
			this.requestUpdate();
		}
		return true;
	}
	nextEditAddress(address, direction, current = () => true) {
		const start = this.locateEdit(address);
		const host = this.inlineHost;
		const editing = this.editingState;
		if (!start || !host || !editing) return void 0;
		const eligible = this.getVisibleColumns().flatMap(({ key }, index) => {
			const column = this.columnForEdit(key);
			return column?.editable ? [{
				key,
				index,
				column
			}] : [];
		});
		if (!eligible.length) return void 0;
		if (direction === -1) eligible.reverse();
		const rows = this.engine.getRows();
		const rowKeyProperty = this.engine.getConfig().selection.rowKey;
		const { schema, adoption } = editing;
		const columnOrder = this.columnDefs;
		const schedule = globalThis.scheduler;
		const valid = () => current() && this.inlineHost === host && this.engine.getRows() === rows && editing.schema === schema && editing.adoption === adoption && this.columnDefs === columnOrder;
		let rowIndex = start.rowIndex;
		let columnIndex = 0;
		const search = () => {
			if (!valid()) return null;
			const deadline = performance.now() + 4;
			let probes = 0;
			while (rowIndex >= 0 && rowIndex < rows.length) {
				if (++probes % 32 === 0) {
					if (!valid()) return null;
					if (performance.now() >= deadline) return (schedule?.yield?.() ?? new Promise((resolve) => setTimeout(resolve, 0))).then(search);
				}
				const entry = eligible[columnIndex];
				const candidateRow = rowIndex;
				if (++columnIndex === eligible.length) {
					columnIndex = 0;
					rowIndex += direction;
				}
				if (candidateRow === start.rowIndex && (entry.index - start.columnIndex) * direction <= 0) continue;
				if (this.hiddenColumnKeys.has(entry.key)) continue;
				const row = rows[candidateRow];
				const rowKey = row && typeof row === "object" ? Reflect.get(row, rowKeyProperty) : void 0;
				if (typeof rowKey !== "string" && typeof rowKey !== "number") continue;
				const next = {
					rowKey,
					columnKey: entry.key
				};
				if (host.controller.canStart(next, entry.column) && this.engine.getDisplayedRowIndexForKey(rowKey) === candidateRow) return valid() ? next : null;
			}
		};
		return search();
	}
	getInlineHost() {
		const editing = this.editingState;
		if (!editing?.options || !this.isConnected || editing.needsData || editing.adopting) return void 0;
		const options = editing.options;
		const config = this.engine.getConfig();
		const external = config.queryMode === "external";
		if (config.selection.rowKey === void 0 || !this.sourceColumnDefs.length || external && (typeof options.scopeKey !== "string" && !(typeof options.scopeKey === "number" && Number.isFinite(options.scopeKey)) || isGridEditingExternalApply(this.engine))) return void 0;
		if (this.inlineHost) return this.inlineHost;
		const row = (key) => readGridEditingRow(this.engine, key);
		const address = (rowIndex, columnIndex) => this.editAddress(rowIndex, this.getVisibleColumns()[columnIndex]?.key);
		return this.inlineHost = createInlineHost({
			element: this,
			root: () => this.renderRoot,
			address: (cell) => address(Number(cell.dataset.rowIndex), Number(cell.dataset.columnIndex)),
			activeAddress: () => this.activeCell ? address(this.activeCell.rowIndex, this.activeCell.columnIndex) : void 0,
			cell: (target) => this.editCell(target),
			mountedCells: () => this.renderRoot.querySelectorAll(".cell[role=\"gridcell\"]"),
			displayed: (target) => this.locateEdit(target) !== void 0,
			pending: () => this.isUpdatePending,
			adjacent: (target, direction, current) => this.nextEditAddress(target, direction, current),
			focusCell: (target, reveal) => this.focusEditingCell(target, reveal),
			anchor: (target) => this.focusEditingCell(target, false, false),
			label: (target) => `${this.getColumnLabel(target.columnKey)}, row ${String(target.rowKey)}`,
			previewSource: (target) => {
				const position = this.locateEdit(target);
				const column = position && this.getVisibleColumns()[position.columnIndex];
				return position && {
					rowIndex: position.rowIndex,
					row: row(target.rowKey),
					render: column?.render,
					adoption: editing.adoption,
					rowEpoch: this.targetedRowEpochs.get(position.rowIndex)
				};
			},
			formatPreview: (value) => this.formatCellValue(value),
			viewport: () => this.renderRoot?.querySelector(".viewport") ?? null,
			updated: () => this.updateComplete
		}, {
			external,
			row,
			column: (key) => this.columnForEdit(key),
			validationPool: () => this.editingValidationPool ??= createGridValidationPool(),
			hasColumn: (key) => !!this.sourceColumnForEdit(key),
			dependencyRevision: (key) => this.sourceColumnForEdit(key)?.edit?.revision,
			read: (source, key) => {
				const column = this.sourceColumnForEdit(key);
				if (column?.edit?.read) return column.edit.read(source);
				if (column?.accessor) throw TypeError("Computed validation dependencies need an explicit read");
				return Reflect.get(source, key);
			},
			displayed: (target) => !editing.adopting && this.locateEdit(target) !== void 0,
			blocked: () => editing.adopting > 0 || external && isGridEditingExternalApply(this.engine),
			schema: () => editing.schema,
			adopt: (publication) => publication.kind === "local" ? this.adoptLocalData(publication.data, publication) : this.adoptExternalState(publication.state, publication)
		}, options);
	}
	requestUpdate(...args) {
		this.completeRowRenderEpoch = (this.completeRowRenderEpoch ?? 0) + 1;
		this.targetedRowEpochs?.clear();
		super.requestUpdate(...args);
	}
	static {
		this.properties = {
			theme: {
				type: String,
				reflect: true
			},
			ariaLabel: {
				type: String,
				attribute: "aria-label",
				reflect: true
			},
			ariaDescription: {
				type: String,
				attribute: "aria-description",
				reflect: true
			},
			screenReaderAnnouncements: {
				type: Boolean,
				attribute: "screen-reader-announcements",
				reflect: true
			}
		};
	}
	constructor() {
		super();
		this.gridId = `litgrid-${DataGrid.nextInstanceId++}`;
		this.engine = createGridEngine();
		this.completeRowRenderEpoch = 0;
		this.nextTargetedRowEpoch = 0;
		this.targetedRowEpochs = /* @__PURE__ */ new Map();
		this.renderedRowEnd = 0;
		this.lastAdoptedLocalData = [];
		this.fixedRowVirtualizer = createVirtualizer({
			rowHeight: 36,
			viewportHeight: 320,
			overscan: 4
		});
		this.variableRowVirtualizer = createVariableVirtualizer({
			sizes: [],
			viewportSize: 320,
			overscan: 4
		});
		this.columnVirtualizer = createVariableVirtualizer({
			sizes: [],
			viewportSize: 0,
			overscan: 2
		});
		this.rowHeight = 36;
		this.height = 320;
		this.overscan = 4;
		this.columnOverscan = 2;
		this._bestFitSampleSize = 10;
		this.horizontalScrollLeft = 0;
		this.viewportWidth = 0;
		this.scrollbarWidth = 0;
		this.columnDefs = [];
		this.sourceColumnDefs = [];
		this.columnAlignments = /* @__PURE__ */ new Map();
		this.hasColumnAlignment = false;
		this._inferColumns = true;
		this.columnWidths = /* @__PURE__ */ new Map();
		this.hiddenColumnKeys = /* @__PURE__ */ new Set();
		this._columnStateStorageKey = null;
		this.rowHeights = /* @__PURE__ */ new Map();
		this.bestFitWidths = /* @__PURE__ */ new Map();
		this.columnResizeState = null;
		this.rowResizeState = null;
		this.columnReorderState = null;
		this.columnDragPreview = null;
		this.previousBodyCursor = "";
		this.previousBodyUserSelect = "";
		this.activeHeaderMenu = null;
		this.headerMenuCapabilities = {
			sortable: true,
			filterable: true
		};
		this.columnChooserOpen = false;
		this.columnChooserPosition = null;
		this.quickSearchVisible = false;
		this.quickSearchDraft = "";
		this.quickSearchDebounceId = null;
		this.sourceRowCount = 0;
		this.filterDrafts = /* @__PURE__ */ new Map();
		this.measureContainer = null;
		this.viewportElement = null;
		this.scrollRAFId = null;
		this.pendingScrollTop = 0;
		this.pendingScrollLeft = 0;
		this.previousPendingScrollTop = 0;
		this.headerRowElement = null;
		this.activeCell = null;
		this.shouldFocusActiveCell = false;
		this.gridCellHasFocus = false;
		this.shouldFocusViewport = false;
		this.renderedActiveCellId = null;
		this.renderedRowStart = 0;
		this.renderedColumnStart = 0;
		this.headerMenuTrigger = null;
		this.shouldFocusHeaderMenu = false;
		this.shouldRestoreHeaderMenuFocus = false;
		this.screenReaderMessage = "";
		this.lastScreenReaderAnnouncement = "";
		this.paginationFocusTarget = null;
		this.maxScrollableHeight = 67108864;
		this.lastTotalSize = 0;
		this.lastDisplayTotal = 0;
		this.quickSearchDebounceThreshold = 1e4;
		this.quickSearchDebounceMs = 150;
		this.textMeasureContext = null;
		this.handleColumnReorder = (event) => {
			const state = this.columnReorderState;
			if (!state) return;
			if (!state.hasMoved && Math.abs(event.clientX - state.startX) < 5) return;
			if (!state.hasMoved) {
				state.hasMoved = true;
				this.startBodyResize("grabbing");
			}
			this.updateColumnDragPreview(state.columnKey, event.clientX, event.clientY);
			const viewport = this.viewportElement ?? this.renderRoot.querySelector(".viewport");
			if (viewport) {
				const bounds = viewport.getBoundingClientRect();
				const edgeSize = 32;
				if (event.clientX < bounds.left + edgeSize) viewport.scrollLeft = Math.max(0, viewport.scrollLeft - 16);
				else if (event.clientX > bounds.right - edgeSize) viewport.scrollLeft += 16;
			}
			const target = Array.from(this.renderRoot.querySelectorAll(".header-cell[data-column-key]")).find((header) => {
				const bounds = header.getBoundingClientRect();
				return event.clientX >= bounds.left && event.clientX <= bounds.right;
			});
			if (!target) {
				this.requestUpdate();
				return;
			}
			const targetKey = target.dataset.columnKey;
			const targetIndex = this.getResolvedColumns().findIndex((column) => column.key === targetKey);
			if (targetIndex < 0) return;
			const bounds = target.getBoundingClientRect();
			let nextIndex = targetIndex + (event.clientX > bounds.left + bounds.width / 2 ? 1 : 0);
			if (state.sourceIndex < nextIndex) nextIndex -= 1;
			state.targetIndex = Math.max(0, Math.min(nextIndex, this.getResolvedColumns().length - 1));
			this.requestUpdate();
		};
		this.stopColumnReorder = () => {
			this.finishColumnReorder();
		};
		this.handleColumnResize = (event) => {
			if (!this.columnResizeState) return;
			const nextWidth = Math.max(64, this.columnResizeState.startWidth + event.clientX - this.columnResizeState.startX);
			this.columnWidths.set(this.columnResizeState.columnKey, nextWidth);
			this.requestUpdate();
		};
		this.stopColumnResize = () => {
			this.finishColumnResize();
		};
		this.handleRowResize = (event) => {
			if (!this.rowResizeState) return;
			const nextHeight = Math.max(28, this.rowResizeState.startHeight + event.clientY - this.rowResizeState.startY);
			this.setRowHeight(this.rowResizeState.rowIndex, nextHeight);
		};
		this.stopRowResize = () => {
			if (!this.rowResizeState) return;
			this.rowResizeState = null;
			this.stopBodyResize();
			window.removeEventListener("pointermove", this.handleRowResize);
			window.removeEventListener("pointerup", this.stopRowResize);
		};
		this.handleScroll = (event) => {
			const target = event.currentTarget;
			const scrollLeft = target?.scrollLeft ?? 0;
			this.pendingScrollTop = target?.scrollTop ?? 0;
			this.pendingScrollLeft = scrollLeft;
			this.horizontalScrollLeft = scrollLeft;
			this.headerRowElement = this.headerRowElement ?? this.renderRoot.querySelector(".header-column-row");
			if (this.headerRowElement) this.headerRowElement.style.transform = `translateX(${-scrollLeft}px)`;
			if (this.scrollRAFId !== null) return;
			this.scrollRAFId = requestAnimationFrame(() => {
				this.scrollRAFId = null;
				const rowVirtualizer = this.hasCustomRowHeights() ? this.variableRowVirtualizer : this.fixedRowVirtualizer;
				const measuredDisplay = this.lastDisplayTotal > 0 ? this.lastDisplayTotal : Math.min(this.lastTotalSize || 0, this.maxScrollableHeight);
				const viewportH = Math.max(0, this.height || 0);
				const scrollMapping = mapDisplayScrollOffset({
					displayScrollOffset: this.pendingScrollTop,
					previousDisplayScrollOffset: this.previousPendingScrollTop,
					displaySize: measuredDisplay,
					totalSize: this.lastTotalSize,
					viewportSize: viewportH
				});
				rowVirtualizer.setScrollOffset(scrollMapping.scrollOffset);
				this.columnVirtualizer.setScrollOffset(this.pendingScrollLeft);
				this.previousPendingScrollTop = this.pendingScrollTop;
				this.requestUpdate();
			});
		};
		this.theme = "light";
		this.ariaLabel = "Data grid";
		this.ariaDescription = "";
		this.screenReaderAnnouncements = true;
		this.engine.onSelectionChange((detail) => {
			this.requestUpdate();
			this.dispatchEvent(new CustomEvent("selection-change", {
				detail,
				bubbles: true,
				composed: true
			}));
		});
		this.engine.onQueryChange((detail) => {
			this.quickSearchDraft = detail.query.search;
			this.clearBestFitWidths();
			this.resetVerticalScroll();
			this.requestUpdate();
			this.supersedeExternalEditing();
			this.dispatchEvent(new CustomEvent("query-change", {
				detail,
				bubbles: true,
				composed: true
			}));
		});
	}
	static {
		this.styles = [
			lightThemeStyles,
			darkThemeStyles,
			i$6`
    :host {
      display: block;
      min-width: 0;
      max-width: 100%;
      color: var(--litgrid-color-text);
      font: 14px/1.4 system-ui, sans-serif;
    }

    .shell {
      position: relative;
      border: 1px solid var(--litgrid-color-border-strong);
      border-radius: 12px;
      background: var(--litgrid-color-surface);
      box-shadow: var(--litgrid-shadow-shell);
      overflow: hidden;
    }

    .viewport-frame {
      position: relative;
      min-width: 0;
    }

    .viewport {
      overflow: auto;
      height: var(--grid-height, 320px);
    }

    /* The transient external status covers only the body and never enters the
       normal layout flow. Header/search/footer positions remain unchanged. */
    .external-status {
      position: absolute;
      inset: 0;
      z-index: 2;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: var(--litgrid-color-surface);
      color: var(--litgrid-color-text-strong);
      text-align: center;
      pointer-events: none;
    }

    .external-status-label {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      max-width: 100%;
      border: 1px solid var(--litgrid-color-border);
      border-radius: 8px;
      padding: 10px 14px;
      background: var(--litgrid-color-surface-subtle);
      font-weight: 600;
    }

    .external-status.loading .external-status-label::before {
      content: '';
      box-sizing: border-box;
      flex: none;
      width: 16px;
      height: 16px;
      border: 2px solid var(--litgrid-color-border-strong);
      border-top-color: var(--litgrid-color-accent);
      border-radius: 50%;
      animation: litgrid-external-loading-spin 0.8s linear infinite;
    }

    @keyframes litgrid-external-loading-spin {
      to { transform: rotate(360deg); }
    }

    @media (prefers-reduced-motion: reduce) {
      .external-status.loading .external-status-label::before {
        animation: none;
      }
    }

    .screen-reader-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    .header-column-row,
    .row {
      display: grid;
      grid-template-columns: var(--virtual-grid-template);
    }

    .header-shell {
      position: relative;
      z-index: 3;
      display: grid;
      grid-template-columns: var(--header-grid-template);
      border-bottom: 1px solid var(--litgrid-color-border);
      background: var(--litgrid-color-surface-subtle);
    }

    .header-clip {
      overflow: visible;
      z-index: 3;
    }

    .header-column-row {
      position: relative;
      z-index: 2;
      width: var(--total-column-width);
      color: var(--litgrid-color-text-header);
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.03em;
      text-transform: uppercase;
    }

    .header-cell,
    .row-header-cell,
    .cell {
      box-sizing: border-box;
      min-width: 0;
      padding: 0 12px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

        .header-cell {
      position: relative;
      z-index: 2;
      overflow: visible;
      height: 36px;
      display: flex;
      align-items: center;
      border-right: 1px solid var(--litgrid-color-border-subtle);
      cursor: grab;
      touch-action: none;
    }

    .header-cell-reordering {
      opacity: 0.55;
      cursor: grabbing;
    }

    .header-cell-drop-before::before,
    .header-cell-drop-after::after {
      position: absolute;
      top: 0;
      bottom: 0;
      z-index: 4;
      width: 2px;
      background: var(--litgrid-color-accent);
      content: '';
      pointer-events: none;
    }

    .header-cell-drop-before::before {
      left: -1px;
    }

    .header-cell-drop-after::after {
      right: -1px;
    }

    .row-header-cell {
      position: sticky;
      left: 0;
      z-index: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      width: var(--row-header-width, 0px);
      border-right: 1px solid var(--litgrid-color-border);
      background: var(--litgrid-color-surface-subtle);
      color: var(--litgrid-color-text-subtle);
      font-size: 12px;
      font-weight: 600;
      user-select: none;
    }

    .header-row-header {
      position: relative;
      /* Cover translated headers without clipping menus below the header. */
      z-index: 4;
      height: 36px;
      border-right: 1px solid var(--litgrid-color-border);
    }

    .header-label {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .header-actions {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin-left: auto;
      position: relative;
      z-index: 2;
    }

    .header-action-button {
      border: none;
      background: transparent;
      cursor: pointer;
      color: var(--litgrid-color-text-muted);
      font-size: 16px;
      line-height: 1;
      padding: 4px;
      border-radius: 4px;
    }

    .header-action-button:hover {
      background: var(--litgrid-color-control-hover);
    }

    .header-menu {
      position: absolute;
      top: calc(100% + 4px);
      right: 0;
      left: auto;
      display: flex;
      flex-direction: column;
      min-width: 180px;
      border: 1px solid var(--litgrid-color-border);
      border-radius: 8px;
      background: var(--litgrid-color-surface);
      box-shadow: var(--litgrid-shadow-menu);
      padding: 6px 0;
      z-index: 10000;
      pointer-events: auto;
    }

    .header-menu-right {
      left: 0;
      right: auto;
    }

    .header-menu button {
      width: 100%;
      border: none;
      background: transparent;
      text-align: left;
      padding: 10px 12px;
      cursor: pointer;
      color: var(--litgrid-color-text-strong);
      font-size: 13px;
    }

    .header-menu-divider {
      height: 1px;
      margin: 6px 0;
      background: var(--litgrid-color-border-subtle);
      border: none;
    }

    .header-menu button:hover {
      background: var(--litgrid-color-surface-hover);
    }

    .quick-search {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-bottom: 1px solid var(--litgrid-color-border);
      background: var(--litgrid-color-surface-subtle);
    }

    .quick-search-description {
      flex-basis: 100%;
      color: var(--litgrid-color-text);
      font-size: 12px;
      line-height: 1.4;
    }

    .quick-search input {
      flex: 1;
      min-width: 0;
      border: 1px solid var(--litgrid-color-border);
      border-radius: 6px;
      background: var(--litgrid-color-surface);
      color: var(--litgrid-color-text-strong);
      font: inherit;
      padding: 7px 9px;
    }

    .quick-search button {
      border: 1px solid var(--litgrid-color-border);
      border-radius: 6px;
      background: var(--litgrid-color-surface);
      color: var(--litgrid-color-text-strong);
      font: inherit;
      padding: 7px 9px;
      cursor: pointer;
    }

    .header-filter {
      display: grid;
      gap: 6px;
      padding: 8px 12px;
      border-top: 1px solid var(--litgrid-color-border-subtle);
    }

    .header-filter select,
    .header-filter input {
      box-sizing: border-box;
      width: 100%;
      min-width: 0;
      border: 1px solid var(--litgrid-color-border);
      border-radius: 4px;
      padding: 6px 8px;
      font: inherit;
    }

    .header-filter-actions {
      display: flex;
      gap: 6px;
    }

    .header-filter-actions button {
      flex: 1;
      padding: 6px 8px;
    }

    .header-filter-indicator {
      margin-left: 4px;
      color: var(--litgrid-color-accent);
      font-size: 14px;
    }

    .resize-handle {
      position: absolute;
      top: 0;
      right: -4px;
      z-index: 1;
      width: 8px;
      height: 100%;
      cursor: col-resize;
      touch-action: none;
    }

    .resize-handle::after {
      content: '';
      position: absolute;
      top: 8px;
      right: 3px;
      width: 1px;
      height: calc(100% - 16px);
      background: var(--litgrid-color-resize-indicator);
      opacity: 0;
      transition: opacity 120ms ease;
    }

    .resize-handle:hover::after {
      opacity: 1;
    }

    .row-resize-handle {
      position: absolute;
      right: 0;
      bottom: -4px;
      left: 0;
      z-index: 2;
      height: 8px;
      cursor: row-resize;
      touch-action: none;
    }

    .row-resize-handle::after {
      content: '';
      position: absolute;
      right: 10px;
      bottom: 3px;
      left: 10px;
      height: 1px;
      background: var(--litgrid-color-resize-indicator);
      opacity: 0;
      transition: opacity 120ms ease;
    }

    .row-resize-handle:hover::after {
      opacity: 1;
    }

    .header-cell:last-child,
    .cell:last-child {
      border-right: 0;
    }

    .column-spacer {
      min-width: 0;
    }

    .header-gutter {
      height: 36px;
      border-left: 1px solid var(--litgrid-color-border-subtle);
      background: var(--litgrid-color-surface-subtle);
    }

    .content {
      box-sizing: border-box;
      transform: translateY(var(--offset-top, 0px));
      width: var(--total-row-width);
    }

    .row {
      box-sizing: border-box;
      width: var(--total-row-width);
      border-bottom: 1px solid var(--litgrid-color-row-border);
      background:
        linear-gradient(90deg, var(--litgrid-color-row-start), var(--litgrid-color-row-end));
    }

    .row-selectable,
    .cell-selectable {
      cursor: pointer;
    }

    .row-selected {
      background: var(--litgrid-color-accent-soft);
      box-shadow: inset 3px 0 0 var(--litgrid-color-accent);
    }

    .row:last-child {
      border-bottom: 0;
    }

    .cell {
      display: flex;
      align-items: center;
      border-right: 1px solid var(--litgrid-color-cell-border);
    }

    .cell-align-left { justify-content: left; text-align: left; }
    .cell-align-right { justify-content: right; text-align: right; }
    .cell-align-center { justify-content: center; text-align: center; }
    .cell-align-start { justify-content: start; text-align: start; }
    .cell-align-end { justify-content: end; text-align: end; }
    .header-cell[class*="cell-align-"] .header-label { flex: 1; }
    .header-cell[class*="cell-align-"] .header-actions { flex-shrink: 0; }

    .cell-selected {
      background: var(--litgrid-color-accent-selected);
      outline: 2px solid var(--litgrid-color-accent);
      outline-offset: -2px;
    }

    .cell-active {
      outline: 2px solid var(--litgrid-color-accent);
      outline-offset: -2px;
    }


    .row-selected .row-header-cell {
      background: var(--litgrid-color-accent-selected);
      color: var(--litgrid-color-accent-text);
    }

    .selection-checkbox {
      width: 16px;
      height: 16px;
      margin: 0;
      accent-color: var(--litgrid-color-accent);
      cursor: pointer;
    }

    .selection-checkbox:disabled {
      cursor: default;
    }

            .column-chooser-dialog {
              position: absolute;
              top: 36px;
              right: 8px;
              z-index: 6;
      min-width: 180px;
      padding: 6px;
      border: 1px solid var(--litgrid-color-border);
      border-radius: 6px;
      background: var(--litgrid-color-surface);
      box-shadow: var(--litgrid-shadow-dialog);
    }

        .column-chooser-empty {
      display: flex;
      justify-content: flex-end;
      padding: 6px 8px;
      border-bottom: 1px solid var(--litgrid-color-border-subtle);
      background: var(--litgrid-color-surface-subtle);
    }

    .column-chooser-empty button {
      border: 1px solid var(--litgrid-color-border);
      border-radius: 6px;
      background: var(--litgrid-color-surface);
      color: var(--litgrid-color-text-header);
      font: inherit;
      padding: 4px 8px;
      cursor: pointer;
    }

        .column-chooser-dialog,
        .column-chooser-menu {
          padding-top: 34px;
        }

        .column-chooser-close {
          position: absolute;
          top: 5px;
          right: 5px;
          width: 24px !important;
          min-width: 24px;
          height: 24px;
          padding: 0 !important;
          border: 0 !important;
          background: transparent !important;
          color: var(--litgrid-color-text-muted);
          font-size: 20px !important;
          line-height: 1;
          cursor: pointer;
        }

        .column-chooser-dialog label,
        .column-chooser-menu label {
          display: flex;
      align-items: center;
      gap: 8px;
      padding: 5px 6px;
      color: var(--litgrid-color-text-header);
      cursor: pointer;
    }

    .pagination {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: 10px;
      min-height: 48px;
      padding: 8px 12px;
      border-top: 1px solid var(--litgrid-color-border);
      color: var(--litgrid-color-text-muted);
      font-size: 13px;
    }

    .pagination-summary,
    .pagination-navigation {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .pagination span,
    .pagination label {
      white-space: nowrap;
    }

    .pagination label {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }

    .pagination button,
    .pagination select {
      flex-shrink: 0;
      border: 1px solid var(--litgrid-color-border);
      border-radius: 6px;
      background: var(--litgrid-color-surface);
      color: var(--litgrid-color-text-strong);
      font: inherit;
      padding: 5px 8px;
    }

    .pagination button:not(:disabled) {
      cursor: pointer;
    }

    .pagination button:disabled {
      cursor: not-allowed;
      opacity: 0.5;
    }
      `
		];
	}
	firstUpdated() {}
	willUpdate() {
		this.reconcileHeaderMenuCapabilities();
	}
	updated() {
		const editing = this.editingState;
		if (editing) {
			const host = this.getInlineHost();
			const editor = host?.controller.present();
			if (host && editor) {
				const rows = this.engine.getRows();
				const { schema, view } = editing;
				const visible = !this.hiddenColumnKeys.has(editor.address.columnKey);
				if (!view || view.rows !== rows || view.schema !== schema || view.visible !== visible) {
					editing.view = {
						rows,
						schema,
						visible
					};
					host.controller.recheck();
				}
			} else {
				editing.view = void 0;
				if (host?.controller.getState().batchOpen) host.controller.recheck();
			}
			host?.sync(true);
		}
		const paginationTarget = this.paginationFocusTarget;
		this.paginationFocusTarget = null;
		if (paginationTarget?.isConnected && paginationTarget.disabled) this.renderRoot.querySelector(".pagination button:not([disabled]), .pagination select")?.focus();
		this.updateScrollbarWidth();
		if (this.shouldFocusViewport) {
			this.shouldFocusViewport = false;
			this.viewportElement?.focus({ preventScroll: true });
		}
		this.focusActiveCell();
		this.focusHeaderMenu();
		try {
			const spacer = this.renderRoot.querySelector(".viewport")?.firstElementChild;
			if (spacer instanceof HTMLElement) {
				const measured = spacer.offsetHeight || 0;
				if (measured > 0 && measured !== this.lastDisplayTotal) this.lastDisplayTotal = measured;
			}
		} catch (e) {}
	}
	disconnectedCallback() {
		if (this.inlineHost) this.retireEditing();
		this.stopColumnResize();
		this.stopRowResize();
		this.stopColumnReorder();
		this.clearQuickSearchDebounce();
		if (this.scrollRAFId !== null) {
			cancelAnimationFrame(this.scrollRAFId);
			this.scrollRAFId = null;
		}
		const viewportElement = this.renderRoot.querySelector(".viewport");
		if (viewportElement) viewportElement.removeEventListener("scroll", this.handleScroll);
		this.headerRowElement = null;
		this.viewportElement = null;
		if (this.measureContainer && this.measureContainer.parentNode) this.measureContainer.parentNode.removeChild(this.measureContainer);
		this.measureContainer = null;
		if (super.disconnectedCallback) super.disconnectedCallback();
	}
	updateVirtualizer(next = {}) {
		const options = {
			viewportSize: this.height,
			overscan: this.overscan,
			...next
		};
		this.height = options.viewportHeight ?? this.height;
		this.overscan = options.overscan;
		this.fixedRowVirtualizer.setOptions({
			rowHeight: this.rowHeight,
			viewportHeight: this.height,
			overscan: this.overscan
		});
		this.variableRowVirtualizer.setOptions(options);
	}
	updateScrollbarWidth() {
		const viewport = this.renderRoot.querySelector(".viewport");
		if (!(viewport instanceof HTMLElement)) return;
		this.viewportElement = viewport;
		const nextWidth = viewport.offsetWidth - viewport.clientWidth;
		const nextViewportWidth = viewport.clientWidth;
		if (nextWidth !== this.scrollbarWidth || nextViewportWidth !== this.viewportWidth) {
			this.scrollbarWidth = nextWidth;
			this.viewportWidth = nextViewportWidth;
			this.requestUpdate();
		}
	}
	getResolvedColumns() {
		if (this.columnDefs.length > 0 || !this._inferColumns) return this.columnDefs;
		return this.inferColumnSchema();
	}
	inferColumnSchema() {
		const firstRow = this.engine.getRows()[0];
		if (firstRow && typeof firstRow === "object" && !Array.isArray(firstRow)) return Object.keys(firstRow).map((key) => ({
			key,
			header: key
		}));
		return [{
			key: "value",
			header: "Value",
			accessor: (row) => row
		}];
	}
	getVisibleColumns() {
		return this.getResolvedColumns().filter((column) => !this.hiddenColumnKeys.has(column.key));
	}
	captureInferredColumnState() {
		if (this.sourceColumnDefs.length || !this._inferColumns) return null;
		const state = this.getColumnState();
		return {
			state,
			activeColumnKey: this.activeCell ? state.columns.filter((column) => column.visible)[this.activeCell.columnIndex]?.key : void 0
		};
	}
	reconcileInferredColumnState(previous) {
		if (!previous || this.sourceColumnDefs.length || !this._inferColumns) return;
		const next = this.inferColumnSchema();
		const keys = new Set(previous.state.columns.map((column) => column.key));
		if (next.length === previous.state.columns.length && next.every((column) => keys.has(column.key))) return;
		const state = resolveColumnState(previous.state, next);
		if (this.columnDefs.length) this.columnDefs = state.columns;
		this.columnWidths = state.widths;
		this.hiddenColumnKeys = state.hiddenKeys;
		if (this.activeCell) {
			const index = this.getVisibleColumns().findIndex((column) => column.key === previous.activeColumnKey);
			if (index >= 0) this.activeCell = {
				...this.activeCell,
				columnIndex: index
			};
		}
	}
	getColumnWidth(column) {
		return resolveColumnWidth(column, this.columnWidths.get(column.key));
	}
	isRowHeaderEnabled() {
		return this.engine.getConfig().rowHeader.enabled;
	}
	hasCheckboxSelection() {
		const selection = this.engine.getConfig().selection;
		return selection.checkboxes && selection.mode === "multi-row";
	}
	isRowHeaderVisible() {
		return this.isRowHeaderEnabled() || this.hasCheckboxSelection();
	}
	getRowHeaderWidth() {
		return this.isRowHeaderVisible() ? this.engine.getConfig().rowHeader.width : 0;
	}
	getRowHeight(rowIndex) {
		return this.rowHeights.get(rowIndex) ?? this.rowHeight;
	}
	get bestFitSampleSize() {
		return this._bestFitSampleSize;
	}
	set bestFitSampleSize(value) {
		if (this._bestFitSampleSize === value) return;
		this._bestFitSampleSize = value;
		this.clearBestFitWidths();
	}
	clearBestFitWidths() {
		this.bestFitWidths.clear();
	}
	getBestFitWidth(columnKey, sampleSize) {
		return this.bestFitWidths.get(columnKey)?.get(sampleSize);
	}
	setBestFitWidth(columnKey, sampleSize, width) {
		const widths = this.bestFitWidths.get(columnKey) ?? /* @__PURE__ */ new Map();
		widths.set(sampleSize, width);
		this.bestFitWidths.set(columnKey, widths);
	}
	getRowSizes() {
		const count = this.engine.getRowCount();
		return Array.from({ length: count }, (_, index) => normalizeRowHeight(this.getRowHeight(index)));
	}
	hasCustomRowHeights() {
		return this.rowHeights.size > 0;
	}
	setRowHeight(rowIndex, height) {
		this.rowHeights.set(rowIndex, normalizeRowHeight(height));
		this.requestUpdate();
	}
	resetRowHeight(rowIndex) {
		this.rowHeights.delete(rowIndex);
		this.requestUpdate();
	}
	resetAllRowHeights() {
		this.rowHeights.clear();
		this.requestUpdate();
	}
	setColumnWidth(columnKey, width) {
		const nextWidth = normalizeColumnWidth(width);
		if (this.columnWidths.get(columnKey) === nextWidth) return;
		this.columnWidths.set(columnKey, nextWidth);
		this.requestUpdate();
		this.commitColumnState("resize");
	}
	resetColumnWidth(columnKey) {
		if (!this.columnWidths.delete(columnKey)) return;
		this.requestUpdate();
		this.commitColumnState("resize");
	}
	resetAllColumnWidths() {
		if (this.columnWidths.size === 0) return;
		this.columnWidths.clear();
		this.requestUpdate();
		this.commitColumnState("resize");
	}
	getColumnOrder() {
		return this.getResolvedColumns().map((column) => column.key);
	}
	applyColumnOrder(columnDefs, columnKey, previousIndex, currentIndex) {
		this.columnDefs = columnDefs;
		this.requestUpdate();
		this.dispatchEvent(new CustomEvent("column-reorder", {
			bubbles: true,
			composed: true,
			detail: {
				columnKey,
				previousIndex,
				currentIndex,
				columnOrder: this.getColumnOrder()
			}
		}));
		this.commitColumnState("reorder");
	}
	moveColumn(columnKey, targetIndex) {
		const columns = this.getResolvedColumns();
		const previousIndex = columns.findIndex((column) => column.key === columnKey);
		if (previousIndex < 0) return;
		const currentIndex = Math.max(0, Math.min(Math.floor(targetIndex), columns.length - 1));
		if (previousIndex === currentIndex) return;
		const nextColumns = [...columns];
		const [column] = nextColumns.splice(previousIndex, 1);
		nextColumns.splice(currentIndex, 0, column);
		this.applyColumnOrder(nextColumns, columnKey, previousIndex, currentIndex);
	}
	setColumnOrder(columnKeys) {
		const columns = this.getResolvedColumns();
		const columnsByKey = new Map(columns.map((column) => [column.key, column]));
		const seen = /* @__PURE__ */ new Set();
		const orderedColumns = [];
		for (const key of columnKeys) {
			const column = columnsByKey.get(key);
			if (column && !seen.has(key)) {
				seen.add(key);
				orderedColumns.push(column);
			}
		}
		for (const column of columns) if (!seen.has(column.key)) orderedColumns.push(column);
		const previousOrder = columns.map((column) => column.key);
		const currentOrder = orderedColumns.map((column) => column.key);
		if (previousOrder.every((key, index) => key === currentOrder[index])) return;
		this.columnDefs = orderedColumns;
		this.activeCell = null;
		this.requestUpdate();
		this.commitColumnState("reorder");
	}
	resetColumnOrder() {
		const sourceOrder = this.sourceColumnDefs.map((column) => column.key);
		if (this.getColumnOrder().every((key, index) => key === sourceOrder[index])) return;
		this.columnDefs = [...this.sourceColumnDefs];
		this.activeCell = null;
		this.requestUpdate();
		this.commitColumnState("reorder");
	}
	setColumnVisible(columnKey, visible) {
		if (!this.getResolvedColumns().some((column) => column.key === columnKey)) return;
		if (this.isColumnVisible(columnKey) === visible) return;
		if (this.editingState) this.editingState.schema++;
		const activeColumnKey = this.activeCell ? this.getVisibleColumns()[this.activeCell.columnIndex]?.key : void 0;
		if (visible) this.hiddenColumnKeys.delete(columnKey);
		else this.hiddenColumnKeys.add(columnKey);
		if (this.activeCell) {
			const nextColumnIndex = this.getVisibleColumns().findIndex((column) => column.key === activeColumnKey);
			this.activeCell = nextColumnIndex < 0 ? null : {
				...this.activeCell,
				columnIndex: nextColumnIndex
			};
		}
		this.requestUpdate();
		this.announceScreenReader(`${this.getColumnLabel(columnKey)} column ${visible ? "shown" : "hidden"}.`);
		this.dispatchEvent(new CustomEvent("column-visibility-change", {
			bubbles: true,
			composed: true,
			detail: {
				columnKey,
				visible,
				visibleColumnKeys: this.getVisibleColumnKeys()
			}
		}));
		this.commitColumnState("visibility");
	}
	isColumnVisible(columnKey) {
		return this.getResolvedColumns().some((column) => column.key === columnKey) && !this.hiddenColumnKeys.has(columnKey);
	}
	getVisibleColumnKeys() {
		return this.getVisibleColumns().map((column) => column.key);
	}
	getColumnState() {
		return createColumnState(this.getResolvedColumns(), this.columnWidths, this.hiddenColumnKeys);
	}
	setColumnState(state) {
		const resolvedState = resolveColumnState(state, this.sourceColumnDefs);
		if (!resolvedState) return;
		this.columnDefs = resolvedState.columns;
		this.columnWidths = resolvedState.widths;
		this.hiddenColumnKeys = resolvedState.hiddenKeys;
		this.activeCell = null;
		this.requestUpdate();
		this.commitColumnState("set");
	}
	resetColumnState() {
		this.columnDefs = [...this.sourceColumnDefs];
		this.columnWidths.clear();
		this.hiddenColumnKeys = new Set(this.sourceColumnDefs.filter((column) => column.hidden).map((column) => column.key));
		this.activeCell = null;
		this.removePersistedColumnState();
		this.requestUpdate();
		this.dispatchColumnStateChange("reset");
	}
	getColumnStateStorage() {
		try {
			return globalThis.localStorage;
		} catch {
			return null;
		}
	}
	restorePersistedColumnState(notify = true) {
		if (!this._columnStateStorageKey || this.sourceColumnDefs.length === 0) return;
		const storage = this.getColumnStateStorage();
		if (!storage) return;
		try {
			const state = parseColumnState(storage.getItem(this._columnStateStorageKey));
			const resolvedState = state && resolveColumnState(state, this.sourceColumnDefs);
			if (!resolvedState) return;
			this.columnDefs = resolvedState.columns;
			this.columnWidths = resolvedState.widths;
			this.hiddenColumnKeys = resolvedState.hiddenKeys;
			this.activeCell = null;
			this.requestUpdate();
			if (notify) this.dispatchColumnStateChange("restore");
		} catch {}
	}
	persistColumnState() {
		if (!this._columnStateStorageKey) return;
		const storage = this.getColumnStateStorage();
		if (!storage) return;
		try {
			storage.setItem(this._columnStateStorageKey, JSON.stringify(this.getColumnState()));
		} catch {}
	}
	removePersistedColumnState() {
		if (!this._columnStateStorageKey) return;
		const storage = this.getColumnStateStorage();
		if (!storage) return;
		try {
			storage.removeItem(this._columnStateStorageKey);
		} catch {}
	}
	commitColumnState(reason) {
		this.persistColumnState();
		this.dispatchColumnStateChange(reason);
	}
	dispatchColumnStateChange(reason) {
		this.dispatchEvent(new CustomEvent("column-state-change", {
			bubbles: true,
			composed: true,
			detail: {
				reason,
				state: this.getColumnState()
			}
		}));
	}
	resetColumnVisibility() {
		const hiddenColumnKeys = new Set(this.getResolvedColumns().filter((column) => column.hidden).map((column) => column.key));
		for (const column of this.getResolvedColumns()) this.setColumnVisible(column.key, !hiddenColumnKeys.has(column.key));
	}
	toggleHeaderMenu(columnKey, event) {
		event.stopPropagation();
		this.columnChooserOpen = false;
		this.columnChooserPosition = null;
		if (this.activeHeaderMenu !== columnKey) {
			const activeFilter = this.engine.getFilters().find((filter) => filter.columnKey === columnKey);
			this.filterDrafts.set(columnKey, activeFilter ?? {
				columnKey,
				operator: "contains",
				value: ""
			});
		}
		const isOpening = this.activeHeaderMenu !== columnKey;
		this.headerMenuCapabilities = this.getColumnCapabilities(columnKey);
		this.activeHeaderMenu = isOpening ? columnKey : null;
		this.headerMenuTrigger = isOpening && event.currentTarget instanceof HTMLButtonElement ? event.currentTarget : null;
		this.shouldFocusHeaderMenu = isOpening;
		this.requestUpdate();
	}
	getColumnCapabilities(columnKey) {
		const column = this.getResolvedColumns().find((column) => column.key === columnKey);
		return {
			sortable: !!column && column.sortable !== false,
			filterable: !!column && column.filterable !== false
		};
	}
	reconcileHeaderMenuCapabilities() {
		if (this.activeHeaderMenu === null) return;
		const next = this.getColumnCapabilities(this.activeHeaderMenu);
		if (!this.isColumnVisible(this.activeHeaderMenu) || next.sortable !== this.headerMenuCapabilities.sortable || next.filterable !== this.headerMenuCapabilities.filterable) this.closeHeaderMenu(true);
	}
	closeHeaderMenu(restoreFocus = false) {
		if (this.activeHeaderMenu === null && !this.columnChooserOpen) return;
		this.activeHeaderMenu = null;
		this.columnChooserOpen = false;
		this.columnChooserPosition = null;
		this.shouldFocusHeaderMenu = false;
		this.shouldRestoreHeaderMenuFocus = restoreFocus;
		this.requestUpdate();
	}
	toggleColumnChooser(event) {
		if (this.columnChooserOpen) {
			this.closeColumnChooser(true);
			return;
		}
		if (event?.currentTarget instanceof HTMLElement) {
			if (!this.activeHeaderMenu && event.currentTarget instanceof HTMLButtonElement) this.headerMenuTrigger = event.currentTarget;
			const shell = this.renderRoot.querySelector(".shell");
			const anchorBounds = (event.currentTarget.closest(".header-menu") ?? event.currentTarget).getBoundingClientRect();
			const shellBounds = shell?.getBoundingClientRect();
			this.columnChooserPosition = shellBounds ? {
				left: anchorBounds.left - shellBounds.left,
				top: anchorBounds.top - shellBounds.top
			} : null;
		} else this.columnChooserPosition = null;
		this.columnChooserOpen = true;
		this.activeHeaderMenu = null;
		this.shouldFocusHeaderMenu = true;
		this.requestUpdate();
	}
	closeColumnChooser(restoreFocus = false) {
		if (!this.columnChooserOpen) return;
		this.columnChooserOpen = false;
		this.columnChooserPosition = null;
		this.shouldFocusHeaderMenu = false;
		this.shouldRestoreHeaderMenuFocus = restoreFocus;
		this.requestUpdate();
	}
	focusHeaderMenu() {
		if (this.shouldRestoreHeaderMenuFocus) {
			this.shouldRestoreHeaderMenuFocus = false;
			(this.headerMenuTrigger?.isConnected ? this.headerMenuTrigger : this.renderRoot.querySelector(".header-action-button, .columns-button") ?? this.viewportElement)?.focus();
			this.headerMenuTrigger = null;
			return;
		}
		if (!this.shouldFocusHeaderMenu) return;
		const firstControl = this.renderRoot.querySelector(".header-menu button, .header-menu input, .header-menu select, .column-chooser-dialog button, .column-chooser-dialog input");
		if (firstControl) {
			this.shouldFocusHeaderMenu = false;
			firstControl.focus();
		}
	}
	handleShellKeyDown(event) {
		if (event.key !== "Escape" || this.activeHeaderMenu === null && !this.columnChooserOpen) return;
		event.preventDefault();
		event.stopPropagation();
		this.closeHeaderMenu(true);
	}
	handleViewportFocus(event) {
		if (event.target !== event.currentTarget || this.activeCell || this.engine.getRowCount() === 0 || this.getVisibleColumns().length === 0) return;
		this.setActiveCell(0, 0);
		this.requestUpdate();
	}
	handleGridFocusIn(event) {
		const target = event.composedPath()[0];
		this.gridCellHasFocus = target instanceof HTMLElement && target.classList.contains("cell");
	}
	announceScreenReader(message) {
		if (!this.screenReaderAnnouncements || !message || message === this.lastScreenReaderAnnouncement) return;
		this.lastScreenReaderAnnouncement = message;
		this.screenReaderMessage = message;
		this.requestUpdate();
	}
	getScreenReaderDescription() {
		if (this.ariaDescription) return this.ariaDescription;
		const mode = this.engine.getConfig().selection.mode;
		const navigation = "Use arrow keys to move between cells. Press F2 to interact with controls in a cell and Escape to return to cell navigation.";
		if (mode === "none") return navigation;
		return `${navigation} ${mode === "multi-row" ? "Press Enter or Space to select a row. Hold Control or Command to toggle a row, or Shift to select a range of rows." : mode === "multi-cell" ? "Press Enter or Space to toggle a cell." : `Press Enter or Space to select a ${mode === "row" ? "row" : "cell"}.`} Press Control or Command C to copy selected cells or rows.`;
	}
	getColumnLabel(columnKey) {
		return (this.getVisibleColumns().find((item) => item.key === columnKey) ?? this.getResolvedColumns().find((item) => item.key === columnKey))?.header ?? columnKey;
	}
	getActiveCellAnnouncement() {
		if (!this.activeCell) return "";
		const { rowIndex, columnIndex } = this.activeCell;
		const column = this.getVisibleColumns()[columnIndex];
		const row = this.engine.getVisibleRows(rowIndex, rowIndex + 1)[0];
		if (!column || row === void 0) return "";
		const value = this.formatCellValue(this.getCellValue(column, row, rowIndex)) || "blank";
		const selected = this.isCellSelectionMode() ? this.engine.isCellSelected(rowIndex, column.key) : this.isRowSelectionMode() && this.engine.isRowSelected(rowIndex);
		return `${this.getColumnLabel(column.key)}, row ${rowIndex + 1} of ${this.engine.getRowCount()}, column ${columnIndex + 1} of ${this.getVisibleColumns().length}, ${value}${selected ? ", selected" : ""}.`;
	}
	announceActiveCell() {
		this.announceScreenReader(this.getActiveCellAnnouncement());
	}
	announceRowSelection(rowIndex, intent = "replace") {
		const anchor = this.engine.getSelection().anchorRowIndex ?? rowIndex;
		if (intent === "range" && this.engine.getConfig().selection.rowKey !== void 0) {
			this.announceScreenReader(`${this.getDisplayedSelectedRowCount()} displayed rows selected.`);
			return;
		}
		this.announceScreenReader(intent === "range" && anchor !== rowIndex ? `Rows ${Math.min(anchor, rowIndex) + 1} through ${Math.max(anchor, rowIndex) + 1} selected.` : `Row ${rowIndex + 1} ${this.engine.isRowSelected(rowIndex) ? "selected" : "deselected"}.`);
	}
	announceCellSelection(rowIndex, columnKey) {
		this.announceScreenReader(`${this.getColumnLabel(columnKey)}, row ${rowIndex + 1} ${this.engine.isCellSelected(rowIndex, columnKey) ? "selected" : "deselected"}.`);
	}
	announceVisibleRowCount(context) {
		if (this.engine.getConfig().queryMode === "external") {
			this.announceScreenReader(`${context}. Server query requested.`);
			return;
		}
		const rowCount = this.engine.getRowCount();
		this.announceScreenReader(rowCount === 0 ? `${context}. No matching rows.` : `${context}. ${rowCount} ${rowCount === 1 ? "row" : "rows"} shown.`);
	}
	handleSortAscending(columnKey) {
		if (!this.getColumnCapabilities(columnKey).sortable) return;
		this.engine.sortBy(columnKey, "asc");
		this.announceScreenReader(`${this.getColumnLabel(columnKey)} ${this.engine.getConfig().queryMode === "external" ? "ascending sort requested" : "sorted ascending"}.`);
		this.requestUpdate();
		this.closeHeaderMenu(true);
	}
	handleSortDescending(columnKey) {
		if (!this.getColumnCapabilities(columnKey).sortable) return;
		this.engine.sortBy(columnKey, "desc");
		this.announceScreenReader(`${this.getColumnLabel(columnKey)} ${this.engine.getConfig().queryMode === "external" ? "descending sort requested" : "sorted descending"}.`);
		this.requestUpdate();
		this.closeHeaderMenu(true);
	}
	handleClearSort(columnKey) {
		if (!this.getColumnCapabilities(columnKey).sortable) return;
		this.engine.clearSort();
		this.announceScreenReader(this.engine.getConfig().queryMode === "external" ? "Clear sorting requested." : "Sorting cleared.");
		this.requestUpdate();
		this.closeHeaderMenu(true);
	}
	handleBestFit(columnKey) {
		this.bestFitColumn(columnKey);
		this.closeHeaderMenu(true);
	}
	handleBestFitAllColumns() {
		this.bestFitAllColumns();
		this.closeHeaderMenu(true);
	}
	getTextMeasureContext() {
		if (this.textMeasureContext) return this.textMeasureContext;
		const context = document.createElement("canvas").getContext("2d");
		if (!context) throw new Error("Unable to create text measurement context");
		context.font = window.getComputedStyle(this).font || "14px system-ui";
		this.textMeasureContext = context;
		return context;
	}
	measureTextWidth(text) {
		return this.getTextMeasureContext().measureText(text).width;
	}
	formatBestFitValue(column, row, rowIndex) {
		if (column.render) {
			const rendered = column.render(this.getCellValue(column, row, rowIndex), row, rowIndex);
			if (typeof rendered === "string" || typeof rendered === "number") return String(rendered);
		}
		return String(this.getCellValue(column, row, rowIndex));
	}
	computeColumnBestFit(columnKey, sampleSize = this.bestFitSampleSize) {
		const column = this.getResolvedColumns().find((item) => item.key === columnKey);
		if (!column) return null;
		const cachedWidth = this.getBestFitWidth(columnKey, sampleSize);
		if (cachedWidth !== void 0) return cachedWidth;
		const rowCount = this.engine.getRowCount();
		const rows = this.engine.getVisibleRows(0, Math.min(rowCount, sampleSize));
		const headerText = column.header ?? column.key;
		let maxWidth = this.measureTextWidth(String(headerText).toUpperCase()) + 44;
		if (!this.measureContainer) try {
			this.measureContainer = document.createElement("div");
			Object.assign(this.measureContainer.style, {
				position: "absolute",
				left: "-9999px",
				top: "0px",
				visibility: "hidden",
				height: "auto",
				width: "auto",
				whiteSpace: "nowrap",
				overflow: "visible"
			});
			document.body.appendChild(this.measureContainer);
		} catch (e) {
			this.measureContainer = null;
		}
		rows.forEach((row, index) => {
			if (column.render) {
				const rendered = column.render(this.getCellValue(column, row, index), row, index);
				if (typeof rendered === "string" || typeof rendered === "number") {
					maxWidth = Math.max(maxWidth, this.measureTextWidth(String(rendered)));
					return;
				}
				if (this.measureContainer) {
					const wrapper = document.createElement("div");
					wrapper.style.whiteSpace = "nowrap";
					this.measureContainer.appendChild(wrapper);
					try {
						D(rendered, wrapper);
						maxWidth = Math.max(maxWidth, Math.ceil(wrapper.scrollWidth));
					} catch (e) {
						const text = this.formatBestFitValue(column, row, index);
						maxWidth = Math.max(maxWidth, this.measureTextWidth(text));
					} finally {
						D(void 0, wrapper);
						this.measureContainer.removeChild(wrapper);
					}
					return;
				}
			}
			const value = this.formatBestFitValue(column, row, index);
			maxWidth = Math.max(maxWidth, this.measureTextWidth(value));
		});
		const width = normalizeColumnWidth(Math.ceil(maxWidth + 24));
		this.setBestFitWidth(columnKey, sampleSize, width);
		return width;
	}
	getFilterDraft(columnKey) {
		return this.filterDrafts.get(columnKey) ?? {
			columnKey,
			operator: "contains",
			value: ""
		};
	}
	updateFilterDraft(columnKey, changes) {
		this.filterDrafts.set(columnKey, {
			...this.getFilterDraft(columnKey),
			...changes
		});
		this.requestUpdate();
	}
	isValueFreeFilter(operator) {
		return operator === "isEmpty" || operator === "isNotEmpty";
	}
	resetVerticalScroll() {
		const viewport = this.renderRoot?.querySelector(".viewport");
		if (viewport) viewport.scrollTop = 0;
		this.pendingScrollTop = 0;
		this.previousPendingScrollTop = 0;
		this.fixedRowVirtualizer.setScrollOffset(0);
		this.variableRowVirtualizer.setScrollOffset(0);
	}
	clearQuickSearchDebounce() {
		if (this.quickSearchDebounceId !== null) {
			clearTimeout(this.quickSearchDebounceId);
			this.quickSearchDebounceId = null;
		}
	}
	applyQuickSearch(query) {
		this.engine.setQuickSearch(query);
		this.resetVerticalScroll();
		this.announceVisibleRowCount(query ? "Quick search updated" : "Quick search cleared");
		this.requestUpdate();
	}
	setQuickSearch(query) {
		this.clearQuickSearchDebounce();
		this.quickSearchDraft = query;
		this.applyQuickSearch(query);
	}
	clearQuickSearch() {
		this.setQuickSearch("");
	}
	getQuickSearch() {
		return this.engine.getQuickSearch();
	}
	toggleQuickSearch() {
		this.quickSearchVisible = !this.quickSearchVisible;
		this.closeHeaderMenu(true);
	}
	handleQuickSearchInput(query) {
		this.quickSearchDraft = query;
		this.clearQuickSearchDebounce();
		const threshold = Math.max(0, Math.floor(this.quickSearchDebounceThreshold));
		const debounceMs = Math.max(0, Math.floor(this.quickSearchDebounceMs));
		const external = this.engine.getConfig().queryMode === "external";
		if (debounceMs === 0 || !external && this.sourceRowCount < threshold) {
			this.applyQuickSearch(query);
			return;
		}
		this.quickSearchDebounceId = setTimeout(() => {
			this.quickSearchDebounceId = null;
			this.applyQuickSearch(query);
		}, debounceMs);
		this.requestUpdate();
	}
	setFilter(filter) {
		this.engine.setFilter(filter);
		this.filterDrafts.set(filter.columnKey, { ...filter });
		this.resetVerticalScroll();
		this.announceVisibleRowCount(`${this.getColumnLabel(filter.columnKey)} filter applied`);
		this.requestUpdate();
	}
	clearFilter(columnKey) {
		this.engine.clearFilter(columnKey);
		if (columnKey) this.filterDrafts.delete(columnKey);
		else this.filterDrafts.clear();
		this.resetVerticalScroll();
		this.announceVisibleRowCount(columnKey ? `${this.getColumnLabel(columnKey)} filter cleared` : "All filters cleared");
		this.requestUpdate();
	}
	getFilters() {
		return this.engine.getFilters();
	}
	sortBy(columnKey, direction) {
		this.engine.sortBy(columnKey, direction);
		this.resetVerticalScroll();
		this.requestUpdate();
	}
	clearSort() {
		this.engine.clearSort();
		this.resetVerticalScroll();
		this.requestUpdate();
	}
	getQuery() {
		return this.engine.getQuery();
	}
	refreshQuery() {
		this.engine.refreshQuery();
	}
	get externalState() {
		return this.engine.getExternalState();
	}
	set externalState(value) {
		if (value) this.setExternalState(value);
	}
	setExternalState(value) {
		return this.adoptExternalState(value);
	}
	supersedeExternalEditing() {
		const editing = this.editingState;
		if (!editing) return;
		editing.adoption++;
		this.inlineHost?.controller.adopted(void 0, false);
	}
	adoptExternalState(value, publication) {
		const preservePendingSearch = this.quickSearchDebounceId !== null && this.engine.getConfig().queryMode === "external" && value.requestId === this.engine.getQuery().requestId;
		const inferred = this.captureInferredColumnState();
		const editing = this.editingState;
		const boundary = editing?.boundary;
		const observed = editing?.adoption;
		const requestId = editing ? value.requestId : void 0;
		let accepted;
		if (editing) {
			if (publication && editing.adopting) return false;
			editing.adopting++;
			try {
				accepted = this.engine.setExternalState(value);
			} finally {
				this.finishEditingAdoption(editing);
			}
		} else accepted = this.engine.setExternalState(value);
		if (!accepted) return false;
		this.reconcileInferredColumnState(inferred);
		if (!preservePendingSearch) {
			this.clearQuickSearchDebounce();
			this.quickSearchDraft = this.engine.getQuickSearch();
		}
		this.filterDrafts = new Map(this.engine.getFilters().map((filter) => [filter.columnKey, filter]));
		this.sourceRowCount = this.engine.getRowCount();
		this.clearBestFitWidths();
		this.requestUpdate();
		if (editing && this.editingState === editing && editing.boundary === boundary && editing.adoption === observed) {
			const result = this.engine.getExternalState();
			if (result && result.requestId === requestId) {
				editing.adoption++;
				const terminal = !result.loading && !result.error;
				if (terminal) editing.needsData = false;
				this.releaseDisabledEditingState(editing);
				(this.inlineHost ?? this.getInlineHost())?.controller.adopted(terminal ? publication : void 0, terminal);
			}
		}
		return true;
	}
	getPageLabel() {
		const pagination = this.engine.getPagination();
		if (this.engine.getConfig().queryMode === "external" && pagination.totalKnown && pagination.pageIndex > 0 && pagination.pageIndex >= pagination.pageCount) return `Page ${pagination.pageIndex + 1} (out of range)`;
		return pagination.totalKnown === false ? `Page ${pagination.pageIndex + 1}` : `Page ${pagination.pageCount === 0 ? 0 : pagination.pageIndex + 1} of ${pagination.pageCount}`;
	}
	setPage(pageIndex) {
		this.rememberPaginationFocus();
		this.engine.setPage(pageIndex);
		this.resetVerticalScroll();
		this.engine.getPagination();
		this.announceScreenReader(`${this.getPageLabel()}.`);
		this.requestUpdate();
	}
	setPageSize(pageSize) {
		this.rememberPaginationFocus();
		this.engine.setPageSize(pageSize);
		this.resetVerticalScroll();
		const pagination = this.engine.getPagination();
		this.announceScreenReader(`${pagination.pageSize} rows per page. ${this.getPageLabel()}.`);
		this.requestUpdate();
	}
	getPagination() {
		return this.engine.getPagination();
	}
	rememberPaginationFocus() {
		const active = this.shadowRoot?.activeElement;
		if (active instanceof HTMLButtonElement && active.closest(".pagination")) this.paginationFocusTarget = active;
	}
	getTotalRowCount() {
		return this.engine.getTotalRowCount();
	}
	selectRow(rowIndex, intent) {
		if (!this.isRowSelectionMode() || !Number.isInteger(rowIndex) || rowIndex < 0 || rowIndex >= this.engine.getRowCount()) return;
		const effectiveIntent = this.engine.getConfig().selection.mode === "row" ? "replace" : intent ?? "replace";
		const previous = this.engine.getSelection();
		const unchanged = effectiveIntent === "range" ? previous.rowIndex === rowIndex && previous.rowIndexes.size === Math.abs((previous.anchorRowIndex ?? rowIndex) - rowIndex) + 1 : effectiveIntent === "replace" && previous.rowIndexes.size === 1 && previous.rowIndexes.has(rowIndex);
		this.engine.selectRow(rowIndex, effectiveIntent);
		if (!unchanged) this.announceRowSelection(rowIndex, effectiveIntent);
		this.requestUpdate();
	}
	announceAllRowsSelected() {
		const count = this.engine.getSelectableRowCount();
		const qualifier = count === this.engine.getRowCount() ? "" : "selectable ";
		this.announceScreenReader(`All ${count} ${qualifier}displayed rows selected.`);
	}
	selectAllRows() {
		if (this.engine.getConfig().selection.mode !== "multi-row" || this.engine.getSelectableRowCount() === 0) return;
		const unchanged = this.engine.getSelection().rowIndexes.size === this.engine.getSelectableRowCount();
		this.engine.selectAllRows();
		if (!unchanged) this.announceAllRowsSelected();
		this.requestUpdate();
	}
	clearSelection() {
		const previous = this.engine.getSelection();
		const hadSelection = previous.rowIndexes.size > 0 || previous.cells.size > 0;
		this.engine.clearSelection();
		if (hadSelection) this.announceScreenReader("Selection cleared.");
		this.requestUpdate();
	}
	getSelection() {
		return this.engine.getSelection();
	}
	getSelectionSnapshot() {
		return this.engine.getSelectionSnapshot();
	}
	selectRowByKey(key, intent) {
		const previous = this.engine.getSelectionSnapshot();
		const selected = this.engine.selectRowByKey(key, intent);
		const next = this.engine.getSelectionSnapshot();
		if (selected && next !== previous) {
			const index = next.rows.find((row) => row.key === key)?.rowIndex ?? previous.rows.find((row) => row.key === key)?.rowIndex;
			if (index !== void 0) this.announceRowSelection(index, intent);
		}
		return selected;
	}
	isRowSelected(rowIndex) {
		return this.engine.isRowSelected(rowIndex);
	}
	isCellSelected(rowIndex, columnKey) {
		return this.engine.isCellSelected(rowIndex, columnKey);
	}
	getSelectedCellsClipboardText() {
		return serializeSelectedCells({
			selection: this.engine.getSelection(),
			rows: this.engine.getRows(),
			columns: this.getVisibleColumns(),
			getCellValue: (column, row, rowIndex) => this.getCellValue(column, row, rowIndex),
			formatValue: (value) => this.formatCellValue(value)
		});
	}
	async copySelectedCells() {
		const text = this.getSelectedCellsClipboardText();
		if (text === null || !navigator.clipboard?.writeText) return false;
		try {
			await navigator.clipboard.writeText(text);
			return true;
		} catch {
			return false;
		}
	}
	getSelectedRowsClipboardText() {
		return serializeSelectedRows({
			selection: this.engine.getSelection(),
			rows: this.engine.getRows(),
			columns: this.getVisibleColumns(),
			getCellValue: (column, row, rowIndex) => this.getCellValue(column, row, rowIndex),
			formatValue: (value) => this.formatCellValue(value)
		});
	}
	async copySelectedRows() {
		const text = this.getSelectedRowsClipboardText();
		if (text === null || !navigator.clipboard?.writeText) return false;
		try {
			await navigator.clipboard.writeText(text);
			return true;
		} catch {
			return false;
		}
	}
	applyHeaderFilter(columnKey) {
		if (!this.getColumnCapabilities(columnKey).filterable) return;
		const filter = this.getFilterDraft(columnKey);
		this.setFilter({
			...filter,
			value: this.isValueFreeFilter(filter.operator) ? void 0 : filter.value
		});
		this.closeHeaderMenu(true);
	}
	clearHeaderFilter(columnKey) {
		if (!this.getColumnCapabilities(columnKey).filterable) return;
		this.clearFilter(columnKey);
		this.closeHeaderMenu(true);
	}
	isColumnFiltered(columnKey) {
		return this.engine.getFilters().some((filter) => filter.columnKey === columnKey);
	}
	bestFitColumn(columnKey) {
		const width = this.computeColumnBestFit(columnKey);
		if (width !== null) this.setColumnWidth(columnKey, width);
		return width;
	}
	bestFitAllColumns() {
		const widths = this.getVisibleColumns().map((column) => ({
			key: column.key,
			width: this.computeColumnBestFit(column.key)
		}));
		widths.forEach((item) => {
			if (item.width !== null) this.setColumnWidth(item.key, item.width);
		});
		return widths;
	}
	startBodyResize(cursor) {
		this.previousBodyCursor = document.body.style.cursor;
		this.previousBodyUserSelect = document.body.style.userSelect;
		document.body.style.cursor = cursor;
		document.body.style.userSelect = "none";
	}
	stopBodyResize() {
		document.body.style.cursor = this.previousBodyCursor;
		document.body.style.userSelect = this.previousBodyUserSelect;
	}
	startColumnReorder(event, column) {
		if (event.button !== 0 || this.columnResizeState || event.target.closest("button, input, select, .resize-handle")) return;
		const sourceIndex = this.getResolvedColumns().findIndex((item) => item.key === column.key);
		if (sourceIndex < 0) return;
		event.preventDefault();
		this.columnReorderState = {
			columnKey: column.key,
			startX: event.clientX,
			sourceIndex,
			targetIndex: sourceIndex,
			hasMoved: false
		};
		window.addEventListener("pointermove", this.handleColumnReorder);
		window.addEventListener("pointerup", this.stopColumnReorder);
		window.addEventListener("pointercancel", this.stopColumnReorder);
	}
	updateColumnDragPreview(columnKey, clientX, clientY) {
		if (!this.columnDragPreview) {
			const column = this.getResolvedColumns().find((item) => item.key === columnKey);
			const source = this.renderRoot.querySelector(`.header-cell[data-column-key="${columnKey}"]`);
			if (!column || !source) return;
			const bounds = source.getBoundingClientRect();
			const theme = getComputedStyle(this);
			const preview = document.createElement("div");
			preview.textContent = column.header ?? column.key;
			Object.assign(preview.style, {
				position: "fixed",
				zIndex: "10001",
				boxSizing: "border-box",
				width: `${bounds.width}px`,
				height: `${bounds.height}px`,
				padding: "0 12px",
				display: "flex",
				alignItems: "center",
				overflow: "hidden",
				textOverflow: "ellipsis",
				whiteSpace: "nowrap",
				border: `1px solid ${theme.getPropertyValue("--litgrid-color-accent")}`,
				borderRadius: "4px",
				background: theme.getPropertyValue("--litgrid-color-surface"),
				color: theme.getPropertyValue("--litgrid-color-text-header"),
				font: "700 12px/1.4 system-ui, sans-serif",
				letterSpacing: "0.03em",
				textTransform: "uppercase",
				boxShadow: theme.getPropertyValue("--litgrid-shadow-dialog"),
				opacity: "0.95",
				pointerEvents: "none"
			});
			document.body.appendChild(preview);
			this.columnDragPreview = preview;
		}
		const preview = this.columnDragPreview;
		preview.style.left = `${clientX - preview.offsetWidth / 2}px`;
		preview.style.top = `${clientY - preview.offsetHeight / 2}px`;
	}
	removeColumnDragPreview() {
		this.columnDragPreview?.remove();
		this.columnDragPreview = null;
	}
	finishColumnReorder(commit = true) {
		const state = this.columnReorderState;
		if (!state) return;
		this.columnReorderState = null;
		window.removeEventListener("pointermove", this.handleColumnReorder);
		window.removeEventListener("pointerup", this.stopColumnReorder);
		window.removeEventListener("pointercancel", this.stopColumnReorder);
		this.removeColumnDragPreview();
		if (state.hasMoved) this.stopBodyResize();
		if (commit && state.hasMoved && state.sourceIndex !== state.targetIndex) this.moveColumn(state.columnKey, state.targetIndex);
		else this.requestUpdate();
	}
	getGridCellId(rowIndex, columnIndex) {
		return `${this.gridId}-cell-${rowIndex}-${columnIndex}`;
	}
	getHeaderRowId() {
		return `${this.gridId}-header-row`;
	}
	getHeaderMenuId(columnKey) {
		return `${this.gridId}-header-menu-${encodeURIComponent(columnKey)}`;
	}
	getRowHeaderColumnHeaderId() {
		return `${this.gridId}-row-header-columnheader`;
	}
	getAriaColumnIndex(columnIndex) {
		return columnIndex + (this.isRowHeaderVisible() ? 2 : 1);
	}
	getHeaderSortDirection(columnKey) {
		const sort = this.engine.getSort();
		return sort.columnKey === columnKey && sort.direction ? sort.direction === "asc" ? "ascending" : "descending" : "none";
	}
	getHeaderCellClass(column) {
		const classes = ["header-cell"];
		if (this.hasColumnAlignment) {
			const alignment = this.columnAlignments.get(column.key);
			if (alignment) classes.push(alignment);
		}
		const state = this.columnReorderState;
		if (!state || !state.hasMoved) return classes.join(" ");
		if (state.columnKey === column.key) classes.push("header-cell-reordering");
		if (this.getResolvedColumns().findIndex((item) => item.key === column.key) === state.targetIndex && state.sourceIndex !== state.targetIndex) classes.push(state.sourceIndex < state.targetIndex ? "header-cell-drop-after" : "header-cell-drop-before");
		return classes.join(" ");
	}
	startColumnResize(event, column) {
		event.preventDefault();
		event.stopPropagation();
		this.columnResizeState = {
			columnKey: column.key,
			startX: event.clientX,
			startWidth: this.getColumnWidth(column)
		};
		this.startBodyResize("col-resize");
		window.addEventListener("pointermove", this.handleColumnResize);
		window.addEventListener("pointerup", this.stopColumnResize);
	}
	finishColumnResize(commit = true) {
		if (!this.columnResizeState) return;
		this.columnResizeState = null;
		if (commit) this.commitColumnState("resize");
		this.stopBodyResize();
		window.removeEventListener("pointermove", this.handleColumnResize);
		window.removeEventListener("pointerup", this.stopColumnResize);
	}
	startRowResize(event, rowIndex) {
		event.preventDefault();
		event.stopPropagation();
		this.rowResizeState = {
			rowIndex,
			startY: event.clientY,
			startHeight: this.getRowHeight(rowIndex)
		};
		this.startBodyResize("row-resize");
		window.addEventListener("pointermove", this.handleRowResize);
		window.addEventListener("pointerup", this.stopRowResize);
	}
	getCellValue(column, row, rowIndex) {
		if (column.accessor) return column.accessor(row, rowIndex);
		if (row && typeof row === "object" && column.key in row) return row[column.key];
		return "";
	}
	formatCellValue(value) {
		if (value == null) return "";
		if (typeof value === "object") return JSON.stringify(value);
		return String(value);
	}
	getSelectionMode() {
		return this.engine.getSelection().mode;
	}
	isRowSelectionMode() {
		const mode = this.getSelectionMode();
		return mode === "row" || mode === "multi-row";
	}
	isCellSelectionMode() {
		const mode = this.getSelectionMode();
		return mode === "cell" || mode === "multi-cell";
	}
	getRowClass(rowIndex) {
		const classes = ["row"];
		if (this.isRowSelectionMode()) classes.push("row-selectable");
		if (this.engine.isRowSelected(rowIndex)) classes.push("row-selected");
		return classes.join(" ");
	}
	getCellClass(rowIndex, columnKey) {
		const classes = ["cell"];
		if (this.hasColumnAlignment) {
			const alignment = this.columnAlignments.get(columnKey);
			if (alignment) classes.push(alignment);
		}
		if (this.isCellSelectionMode()) classes.push("cell-selectable");
		if (this.engine.isCellSelected(rowIndex, columnKey)) classes.push("cell-selected");
		if (this.activeCell?.rowIndex === rowIndex && this.getVisibleColumns()[this.activeCell.columnIndex]?.key === columnKey) classes.push("cell-active");
		return classes.join(" ");
	}
	setActiveCell(rowIndex, columnIndex, shouldFocus = false) {
		const rowCount = this.engine.getRowCount();
		const columnCount = this.getVisibleColumns().length;
		if (rowCount === 0 || columnCount === 0) {
			this.activeCell = null;
			return;
		}
		this.activeCell = {
			rowIndex: Math.max(0, Math.min(rowIndex, rowCount - 1)),
			columnIndex: Math.max(0, Math.min(columnIndex, columnCount - 1))
		};
		this.shouldFocusActiveCell = shouldFocus;
		this.announceActiveCell();
	}
	reconcileActiveCell(rowCount, columnCount) {
		if (!this.activeCell) return;
		if (rowCount === 0 || columnCount === 0) {
			this.activeCell = null;
			this.shouldFocusActiveCell = false;
			return;
		}
		const rowIndex = Math.min(this.activeCell.rowIndex, rowCount - 1);
		const columnIndex = Math.min(this.activeCell.columnIndex, columnCount - 1);
		if (rowIndex !== this.activeCell.rowIndex || columnIndex !== this.activeCell.columnIndex) {
			this.activeCell = {
				rowIndex,
				columnIndex
			};
			this.shouldFocusActiveCell = this.gridCellHasFocus;
		}
	}
	focusActiveCell() {
		if (!this.shouldFocusActiveCell || !this.activeCell || !this.renderedActiveCellId) return;
		const cell = this.renderRoot.querySelector(`.cell[data-row-index="${this.activeCell.rowIndex}"][data-column-index="${this.activeCell.columnIndex}"]`);
		if (cell) {
			this.shouldFocusActiveCell = false;
			cell.focus();
		}
	}
	getRowIndexAtOffset(offset) {
		const rowCount = this.engine.getRowCount();
		if (rowCount === 0) return 0;
		if (!this.hasCustomRowHeights()) return Math.max(0, Math.min(Math.floor(offset / this.rowHeight), rowCount - 1));
		const rowSizes = this.getRowSizes();
		const rowOffsets = new Array(rowCount + 1);
		rowOffsets[0] = 0;
		for (let index = 0; index < rowCount; index += 1) rowOffsets[index + 1] = rowOffsets[index] + rowSizes[index];
		const targetOffset = Math.max(0, Math.min(offset, rowOffsets[rowCount] - 1));
		let low = 0;
		let high = rowCount - 1;
		while (low <= high) {
			const middle = Math.floor((low + high) / 2);
			const middleOffset = rowOffsets[middle];
			const middleBottom = rowOffsets[middle + 1];
			if (targetOffset < middleOffset) high = middle - 1;
			else if (targetOffset >= middleBottom) low = middle + 1;
			else return middle;
		}
		return Math.max(0, Math.min(low, rowCount - 1));
	}
	getPageNavigationRowIndex(rowIndex, direction) {
		const rowTop = this.hasCustomRowHeights() ? this.getRowSizes().slice(0, rowIndex).reduce((total, height) => total + height, 0) : rowIndex * this.rowHeight;
		return this.getRowIndexAtOffset(rowTop + direction * this.height);
	}
	getTabNavigationCell(direction, rowCount, columnCount) {
		if (!this.activeCell) return direction === 1 ? {
			rowIndex: 0,
			columnIndex: 0
		} : {
			rowIndex: rowCount - 1,
			columnIndex: columnCount - 1
		};
		const nextIndex = this.activeCell.rowIndex * columnCount + this.activeCell.columnIndex + direction;
		if (nextIndex < 0 || nextIndex >= rowCount * columnCount) return null;
		return {
			rowIndex: Math.floor(nextIndex / columnCount),
			columnIndex: nextIndex % columnCount
		};
	}
	scrollActiveCellIntoView() {
		const viewport = this.viewportElement ?? this.renderRoot.querySelector(".viewport");
		const activeCell = this.activeCell;
		if (!viewport || !activeCell) return;
		const rowTop = this.hasCustomRowHeights() ? this.getRowSizes().slice(0, activeCell.rowIndex).reduce((total, height) => total + height, 0) : activeCell.rowIndex * this.rowHeight;
		const rowBottom = rowTop + this.getRowHeight(activeCell.rowIndex);
		const displayTotal = this.lastDisplayTotal || this.lastTotalSize;
		const availableVirtualSize = Math.max(0, this.lastTotalSize - this.height);
		const availableDisplaySize = Math.max(0, displayTotal - this.height);
		const currentVirtualOffset = availableDisplaySize > 0 ? viewport.scrollTop * availableVirtualSize / availableDisplaySize : 0;
		let nextVirtualOffset = currentVirtualOffset;
		if (rowTop < currentVirtualOffset) nextVirtualOffset = rowTop;
		else if (rowBottom > currentVirtualOffset + this.height) nextVirtualOffset = rowBottom - this.height;
		if (nextVirtualOffset !== currentVirtualOffset) viewport.scrollTop = availableVirtualSize > 0 ? Math.max(0, Math.min(nextVirtualOffset, availableVirtualSize)) * availableDisplaySize / availableVirtualSize : 0;
		const columns = this.getVisibleColumns();
		const columnLeft = columns.slice(0, activeCell.columnIndex).reduce((total, column) => total + this.getColumnWidth(column), 0);
		const columnRight = columnLeft + this.getColumnWidth(columns[activeCell.columnIndex]);
		const bodyViewportWidth = Math.max(0, viewport.clientWidth - this.getRowHeaderWidth());
		if (columnLeft < viewport.scrollLeft) viewport.scrollLeft = columnLeft;
		else if (columnRight > viewport.scrollLeft + bodyViewportWidth) viewport.scrollLeft = Math.max(0, columnRight - bodyViewportWidth);
	}
	getCellControls(cell) {
		return Array.from(cell.querySelectorAll(CELL_CONTROL_SELECTOR)).filter((control) => !control.matches(":disabled, input[type=\"hidden\"]") && !control.closest("[hidden], [inert]"));
	}
	focusCellControl(control) {
		control.focus({ preventScroll: true });
		return control.getRootNode().activeElement === control;
	}
	syncInteractionCell(cell) {
		const rowIndex = Number(cell.dataset.rowIndex);
		const columnIndex = Number(cell.dataset.columnIndex);
		if (this.activeCell?.rowIndex !== rowIndex || this.activeCell.columnIndex !== columnIndex) {
			this.setActiveCell(rowIndex, columnIndex);
			this.requestUpdate();
		}
	}
	handleKeyDown(event) {
		if (event.defaultPrevented) return;
		let owningCell;
		let insideControl = false;
		for (const target of event.composedPath()) {
			if (!(target instanceof Element)) continue;
			if (target.matches(".cell[role=\"gridcell\"]")) {
				owningCell = target;
				break;
			}
			if (target === event.currentTarget) break;
			if (target.matches(CELL_CONTROL_SELECTOR)) insideControl = true;
		}
		if (insideControl) {
			if (!owningCell) return;
			if (event.key === "Escape") {
				event.preventDefault();
				event.stopPropagation();
				this.syncInteractionCell(owningCell);
				owningCell.focus({ preventScroll: true });
				return;
			}
			const focused = this.renderRoot.activeElement;
			if (event.key !== "Tab" || !focused || focused === owningCell || !owningCell.contains(focused)) return;
			if (focused.shadowRoot?.activeElement) return;
			const controls = this.getCellControls(owningCell).filter((control) => control.tabIndex >= 0 || control === focused || control.matches("[contenteditable]:not([tabindex])"));
			const current = controls.indexOf(focused);
			if (current < 0) return;
			const direction = event.shiftKey ? -1 : 1;
			for (let index = current + direction; index >= 0 && index < controls.length; index += direction) if (this.focusCellControl(controls[index])) {
				event.preventDefault();
				return;
			}
			this.syncInteractionCell(owningCell);
			if (event.shiftKey) {
				event.preventDefault();
				owningCell.focus({ preventScroll: true });
				return;
			}
		}
		const rowCount = this.engine.getRowCount();
		const columnCount = this.getVisibleColumns().length;
		this.reconcileActiveCell(rowCount, columnCount);
		if (rowCount === 0 || columnCount === 0) return;
		if (event.key === "F2" && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
			const active = this.activeCell ?? {
				rowIndex: 0,
				columnIndex: 0
			};
			const cell = owningCell ?? this.renderRoot.querySelector(`.cell[data-row-index="${active.rowIndex}"][data-column-index="${active.columnIndex}"]`);
			if (cell) {
				for (const control of this.getCellControls(cell)) if (this.focusCellControl(control)) {
					event.preventDefault();
					break;
				}
			}
			return;
		}
		if ((event.key === "Enter" || event.key === " ") && !event.altKey) {
			const activeCell = this.activeCell ?? {
				rowIndex: 0,
				columnIndex: 0
			};
			if (this.isCellSelectionMode() && !event.ctrlKey && !event.metaKey) {
				const column = this.getVisibleColumns()[activeCell.columnIndex];
				if (column) {
					event.preventDefault();
					const unchanged = this.engine.getConfig().selection.mode === "cell" && this.engine.isCellSelected(activeCell.rowIndex, column.key);
					this.engine.selectCell(activeCell.rowIndex, column.key);
					if (!unchanged) this.announceCellSelection(activeCell.rowIndex, column.key);
					this.requestUpdate();
				}
			} else if (this.isRowSelectionMode()) {
				event.preventDefault();
				this.selectRow(activeCell.rowIndex, this.getRowSelectionIntent(event));
			}
			return;
		}
		if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "c") {
			const cellText = this.getSelectedCellsClipboardText();
			const rowText = cellText === null ? this.getSelectedRowsClipboardText() : null;
			if (cellText !== null || rowText !== null) {
				event.preventDefault();
				cellText !== null ? this.copySelectedCells() : this.copySelectedRows();
			}
			return;
		}
		if (event.key === "Tab") {
			const nextCell = this.getTabNavigationCell(event.shiftKey ? -1 : 1, rowCount, columnCount);
			if (!nextCell) return;
			event.preventDefault();
			this.setActiveCell(nextCell.rowIndex, nextCell.columnIndex, true);
			this.scrollActiveCellIntoView();
			this.requestUpdate();
			return;
		}
		const activeCell = this.activeCell ?? {
			rowIndex: 0,
			columnIndex: 0
		};
		const delta = {
			ArrowUp: {
				rowIndex: -1,
				columnIndex: 0
			},
			ArrowDown: {
				rowIndex: 1,
				columnIndex: 0
			},
			ArrowLeft: {
				rowIndex: 0,
				columnIndex: -1
			},
			ArrowRight: {
				rowIndex: 0,
				columnIndex: 1
			}
		}[event.key];
		const isGridBoundaryNavigation = event.ctrlKey || event.metaKey;
		let nextCell = null;
		if (delta) nextCell = {
			rowIndex: activeCell.rowIndex + delta.rowIndex,
			columnIndex: activeCell.columnIndex + delta.columnIndex
		};
		else if (event.key === "Home") nextCell = {
			rowIndex: isGridBoundaryNavigation ? 0 : activeCell.rowIndex,
			columnIndex: 0
		};
		else if (event.key === "End") nextCell = {
			rowIndex: isGridBoundaryNavigation ? rowCount - 1 : activeCell.rowIndex,
			columnIndex: columnCount - 1
		};
		else if (event.key === "PageUp" || event.key === "PageDown") nextCell = {
			rowIndex: this.getPageNavigationRowIndex(activeCell.rowIndex, event.key === "PageUp" ? -1 : 1),
			columnIndex: activeCell.columnIndex
		};
		if (!nextCell) return;
		event.preventDefault();
		this.setActiveCell(nextCell.rowIndex, nextCell.columnIndex, true);
		this.scrollActiveCellIntoView();
		this.requestUpdate();
	}
	getRowSelectionIntent(event) {
		if (event.shiftKey) return "range";
		if (event.ctrlKey || event.metaKey) return "toggle";
		return "replace";
	}
	handleRowClick(event, rowIndex) {
		if (!this.isRowSelectionMode()) return;
		this.selectRow(rowIndex, this.getRowSelectionIntent(event));
	}
	handleRowMouseDown(event) {
		if (this.isRowSelectionMode() && event.shiftKey) event.preventDefault();
	}
	handleCellClick(event, rowIndex, column) {
		this.setActiveCell(rowIndex, this.getVisibleColumns().findIndex((item) => item.key === column.key));
		if (!this.isCellSelectionMode()) {
			this.requestUpdate();
			return;
		}
		event.stopPropagation();
		const unchanged = this.engine.getConfig().selection.mode === "cell" && this.engine.isCellSelected(rowIndex, column.key);
		this.engine.selectCell(rowIndex, column.key);
		if (!unchanged) this.announceCellSelection(rowIndex, column.key);
		this.requestUpdate();
	}
	renderCell(column, row, rowIndex) {
		const value = this.getCellValue(column, row, rowIndex);
		const rendered = column.render ? column.render(value, row, rowIndex) : this.formatCellValue(value);
		const content = typeof rendered === "string" || typeof rendered === "number" ? b`${rendered}` : rendered;
		return b`
                        <div
        id=${this.getGridCellId(rowIndex, this.getVisibleColumns().findIndex((item) => item.key === column.key))}
        class=${this.getCellClass(rowIndex, column.key)}
        role="gridcell"
        aria-colindex=${this.getAriaColumnIndex(this.getVisibleColumns().findIndex((item) => item.key === column.key))}
        aria-selected=${this.isCellSelectionMode() ? String(this.engine.isCellSelected(rowIndex, column.key)) : void 0}
        data-row-index=${rowIndex}
        data-column-index=${this.getVisibleColumns().findIndex((item) => item.key === column.key)}
        tabindex=${this.activeCell?.rowIndex === rowIndex && this.getVisibleColumns()[this.activeCell.columnIndex]?.key === column.key ? "0" : "-1"}
        @click=${(event) => this.handleCellClick(event, rowIndex, column)}
      >

        ${h(content)}
      </div>
    `;
	}
	renderRowHeader(rowIndex) {
		if (!this.isRowHeaderVisible()) return "";
		return b`
            <div class="row-header-cell" role="rowheader" aria-colindex="1">
        ${this.hasCheckboxSelection() ? b`<input
              class="selection-checkbox"
              type="checkbox"
              aria-label=${`Select row ${rowIndex + 1}`}
              .checked=${this.engine.isRowSelected(rowIndex)}
              @click=${(event) => event.stopPropagation()}
              @change=${() => this.handleRowCheckboxChange(rowIndex)}
            />` : b`<span>${rowIndex + 1}</span>`}
        <span
          class="row-resize-handle"
          aria-hidden="true"
          @pointerdown=${(event) => this.startRowResize(event, rowIndex)}
        ></span>
      </div>
    `;
	}
	set data(value) {
		this.adoptLocalData(value);
	}
	adoptLocalData(value, publication, refresh = false) {
		const editing = this.editingState;
		if (this.engine.getConfig().queryMode === "external" || publication && editing?.adopting) return false;
		this.clearQuickSearchDebounce();
		const inferred = this.captureInferredColumnState();
		this.sourceRowCount = Array.isArray(value) ? value.length : 0;
		if (editing) {
			const { boundary } = editing;
			const adoption = ++editing.adoption;
			editing.adopting++;
			try {
				this.engine.setData(value ?? []);
			} finally {
				this.finishEditingAdoption(editing);
			}
			if (this.editingState !== editing || adoption !== editing.adoption || boundary !== editing.boundary) return false;
			if (!refresh) editing.needsData = false;
			this.releaseDisabledEditingState(editing);
		} else this.engine.setData(value ?? []);
		this.lastAdoptedLocalData = value ?? [];
		this.reconcileInferredColumnState(inferred);
		this.quickSearchDraft = this.engine.getQuickSearch();
		this.clearBestFitWidths();
		this.announceScreenReader(this.engine.getRowCount() === 0 ? "Grid is empty." : `${this.engine.getRowCount()} ${this.engine.getRowCount() === 1 ? "row" : "rows"} loaded.`);
		this.requestUpdate();
		if (editing && this.editingState === editing) this.getInlineHost()?.controller.adopted(publication);
		return true;
	}
	/** Explicit same-source local synchronization, including sort/filter and identity. */
	refreshData() {
		if (this.engine.getConfig().queryMode === "external") return false;
		this.adoptLocalData(this.lastAdoptedLocalData, void 0, true);
		return true;
	}
	refreshMode(options) {
		const mode = options?.mode ?? "auto";
		if (mode !== "auto" && mode !== "render-only") throw new TypeError("refresh mode must be auto or render-only");
		return mode;
	}
	needsFullLocalRefresh() {
		return this._inferColumns && this.sourceColumnDefs.length === 0 || this.lastAdoptedLocalData.length !== this.sourceRowCount || !!this.engine.getQuickSearch().trim() || this.engine.getFilters().length > 0 || this.engine.getSort().columnKey !== null && this.engine.getSort().direction !== null;
	}
	displayedKeyMatches(index) {
		const property = this.engine.getConfig().selection.rowKey;
		const row = this.engine.getVisibleRows(index, index + 1)[0];
		if (property === void 0) {
			if (this.engine.getConfig().queryMode === "external") return true;
			if (this.engine.getQuickSearch().trim() || this.engine.getFilters().length || this.engine.getSort().columnKey !== null && this.engine.getSort().direction !== null) return false;
			const page = this.engine.getPagination();
			const sourceIndex = index + (page.enabled ? page.pageIndex * page.pageSize : 0);
			return this.lastAdoptedLocalData.length === this.sourceRowCount && Object.is(this.lastAdoptedLocalData[sourceIndex], row);
		}
		if (row === null || typeof row !== "object") return false;
		const key = Reflect.get(row, property);
		return (typeof key === "string" || typeof key === "number" && Number.isFinite(key)) && this.engine.getDisplayedRowIndexForKey(key) === index;
	}
	invalidateDisplayedRows(indexes) {
		const start = this.renderedRowStart;
		const end = this.renderedRowEnd;
		let touched = false;
		for (const index of indexes) {
			if (index < start || index >= end) continue;
			this.targetedRowEpochs.set(index, ++this.nextTargetedRowEpoch);
			touched = true;
		}
		if (touched) {
			for (const index of this.targetedRowEpochs.keys()) if (index < start || index >= end) this.targetedRowEpochs.delete(index);
			super.requestUpdate();
		}
	}
	/**
	* Update an edited loaded row by globally unique selection.rowKey.
	* Auto reconciles local transforms; render-only is an application guarantee
	* that the edit did not change source slots/objects, identity, sorting,
	* membership or layout. Detected source mismatches decline render-only.
	*/
	refreshRow(key, options) {
		return this.refreshRows([key], options) > 0;
	}
	refreshRows(keys, options) {
		if (!Array.isArray(keys)) throw new TypeError("refreshRows expects row keys");
		const mode = this.refreshMode(options);
		const external = this.engine.getConfig().queryMode === "external";
		if (this._inferColumns && this.sourceColumnDefs.length === 0 && (external || mode === "render-only")) return 0;
		const unique = new Set(keys.filter((key) => typeof key === "string" || typeof key === "number" && Number.isFinite(key)));
		if (!unique.size) return 0;
		const resolve = () => {
			const indices = /* @__PURE__ */ new Set();
			for (const key of unique) {
				const index = this.engine.getDisplayedRowIndexForKey(key);
				if (index !== void 0 && this.displayedKeyMatches(index)) indices.add(index);
			}
			return indices;
		};
		const indices = resolve();
		const incomplete = indices.size !== unique.size;
		if (!external && mode === "auto" && (incomplete || this.needsFullLocalRefresh())) {
			this.refreshData();
			return resolve().size;
		}
		if (incomplete && mode === "render-only") return 0;
		this.invalidateDisplayedRows(indices);
		return indices.size;
	}
	/** Refresh current displayed row indexes; range excludes endExclusive. */
	refreshRange(range, options) {
		const mode = this.refreshMode(options);
		if (!range || !Number.isSafeInteger(range.start) || !Number.isSafeInteger(range.endExclusive) || range.start < 0 || range.endExclusive < range.start) throw new RangeError("refreshRange requires 0 <= start <= endExclusive (safe integers)");
		const count = this.engine.getRowCount();
		const start = Math.min(count, range.start);
		const end = Math.min(count, range.endExclusive);
		if (start === end) return 0;
		const external = this.engine.getConfig().queryMode === "external";
		if (this._inferColumns && this.sourceColumnDefs.length === 0 && (external || mode === "render-only")) return 0;
		if (!external && mode === "auto" && this.needsFullLocalRefresh()) {
			this.refreshData();
			return Math.max(0, Math.min(this.engine.getRowCount(), end) - start);
		}
		const indexes = /* @__PURE__ */ new Set();
		for (let index = start; index < end; index++) {
			if (!this.displayedKeyMatches(index)) {
				if (!external && mode === "auto") {
					this.refreshData();
					return Math.max(0, Math.min(this.engine.getRowCount(), end) - start);
				}
				return 0;
			}
			indexes.add(index);
		}
		this.invalidateDisplayedRows(indexes);
		return indexes.size;
	}
	handleRowCheckboxChange(rowIndex) {
		this.selectRow(rowIndex, "toggle");
	}
	getDisplayedSelectedRowCount() {
		return this.engine.getSelectionSnapshot().rowIndexes.length;
	}
	areAllDisplayedRowsSelected() {
		const rowCount = this.engine.getSelectableRowCount();
		return rowCount > 0 && this.getDisplayedSelectedRowCount() === rowCount;
	}
	hasPartiallySelectedDisplayedRows() {
		const selectedCount = this.getDisplayedSelectedRowCount();
		return selectedCount > 0 && selectedCount < this.engine.getSelectableRowCount();
	}
	handleSelectAllRows() {
		if (this.areAllDisplayedRowsSelected()) {
			this.engine.clearSelection();
			this.announceScreenReader("All displayed rows deselected.");
		} else {
			this.engine.selectAllRows();
			this.announceAllRowsSelected();
		}
		this.requestUpdate();
	}
	get inferColumns() {
		return this._inferColumns;
	}
	set inferColumns(value) {
		if (this._inferColumns === value) return;
		this._inferColumns = value;
		this.requestUpdate();
	}
	/** Reconcile an explicit schema, optionally switching its persistence namespace atomically. */
	updateColumnSchema(value, applyOrder = false, storageKey = this._columnStateStorageKey) {
		const prepared = value.some((column) => "align" in column) ? prepareAlignedColumns(value) : void 0;
		const columns = prepared?.columns ?? value.map((column) => ({ ...column }));
		const nextByKey = new Map(columns.map((column) => [column.key, column]));
		if (nextByKey.size !== columns.length) throw new Error("Duplicate column schema keys.");
		if (this.editingState) this.editingState.schema++;
		const previousSchema = this.sourceColumnDefs.length ? this.sourceColumnDefs : this.getResolvedColumns();
		const previousByKey = new Map(previousSchema.map((column) => [column.key, column]));
		const activeCell = this.activeCell;
		const activeColumnKey = activeCell ? this.getVisibleColumns()[activeCell.columnIndex]?.key : void 0;
		const nextStorageKey = typeof storageKey === "string" && storageKey.trim() ? storageKey : null;
		const storageChanged = nextStorageKey !== this._columnStateStorageKey;
		this.columnAlignments = prepared?.alignments ?? (this.columnAlignments.size ? /* @__PURE__ */ new Map() : this.columnAlignments);
		this.hasColumnAlignment = this.columnAlignments.size > 0;
		this.finishColumnResize(false);
		this.finishColumnReorder(false);
		if (storageChanged) {
			this._columnStateStorageKey = nextStorageKey;
			this.sourceColumnDefs = columns;
			this.columnDefs = [...columns];
			this.columnWidths.clear();
			this.hiddenColumnKeys = new Set(columns.filter((column) => column.hidden).map((column) => column.key));
			this.restorePersistedColumnState(false);
		} else {
			for (const key of this.columnWidths.keys()) if (!nextByKey.has(key)) this.columnWidths.delete(key);
			for (const key of this.hiddenColumnKeys) if (!nextByKey.has(key)) this.hiddenColumnKeys.delete(key);
			for (const column of columns) {
				const previous = previousByKey.get(column.key);
				if (!previous || previous.width !== column.width) this.columnWidths.delete(column.key);
				if (!previous || previous.hidden !== column.hidden) if (column.hidden) this.hiddenColumnKeys.add(column.key);
				else this.hiddenColumnKeys.delete(column.key);
			}
			const retained = this.columnDefs.filter((column) => nextByKey.has(column.key)).map((column) => nextByKey.get(column.key));
			const retainedKeys = new Set(retained.map((column) => column.key));
			this.columnDefs = applyOrder ? columns : [...retained, ...columns.filter((column) => !retainedKeys.has(column.key))];
			this.sourceColumnDefs = columns;
			this.persistColumnState();
		}
		this.clearBestFitWidths();
		if (activeCell) {
			const columnIndex = this.getVisibleColumns().findIndex((column) => column.key === activeColumnKey);
			this.activeCell = columnIndex < 0 ? null : {
				...activeCell,
				columnIndex
			};
		}
		this.requestUpdate();
	}
	set columns(value) {
		const input = Array.isArray(value) ? value : [];
		const prepared = input.some((column) => "align" in column) ? prepareAlignedColumns(input) : void 0;
		if (this.editingState) this.editingState.schema++;
		const activeCell = this.activeCell;
		this.columnAlignments = prepared?.alignments ?? (this.columnAlignments.size ? /* @__PURE__ */ new Map() : this.columnAlignments);
		this.hasColumnAlignment = this.columnAlignments.size > 0;
		this.sourceColumnDefs = prepared?.columns ?? [...input];
		this.columnDefs = [...this.sourceColumnDefs];
		this.hiddenColumnKeys = new Set(this.sourceColumnDefs.filter((column) => column.hidden).map((column) => column.key));
		this.clearBestFitWidths();
		this.restorePersistedColumnState();
		this.activeCell = activeCell;
		this.requestUpdate();
	}
	get columnStateStorageKey() {
		return this._columnStateStorageKey;
	}
	set columnStateStorageKey(value) {
		const nextKey = typeof value === "string" && value.trim() ? value : null;
		if (this._columnStateStorageKey === nextKey) return;
		this._columnStateStorageKey = nextKey;
		this.restorePersistedColumnState();
	}
	set config(value) {
		const previousConfig = this.engine.getConfig();
		const previousQueryMode = previousConfig.queryMode;
		const previousExternal = previousQueryMode === "external" && this.editingState ? this.engine.getExternalState() : null;
		const wasVisible = this.isQuickSearchDisplayed();
		const inputFocused = !!this.renderRoot?.querySelector(".quick-search input:focus");
		const editing = this.editingState;
		if (editing && (previousQueryMode !== (value?.queryMode === "external" ? "external" : "local") || previousConfig.selection.rowKey !== value?.selection?.rowKey || !Object.is(previousConfig.selection.scopeKey, value?.selection?.scopeKey))) {
			editing.needsData = true;
			editing.adopting++;
			try {
				this.retireEditing(editing);
				editing.needsData = true;
				this.engine.setConfig(value ?? {});
			} finally {
				this.finishEditingAdoption(editing);
			}
		} else this.engine.setConfig(value ?? {});
		if (previousExternal && !this.engine.getExternalState()) this.supersedeExternalEditing();
		if (previousQueryMode !== "external" && this.engine.getConfig().queryMode === "external") this.lastAdoptedLocalData = [];
		const nowVisible = this.isQuickSearchDisplayed();
		if (wasVisible && !nowVisible) {
			this.clearQuickSearchDebounce();
			this.quickSearchDraft = this.engine.getQuickSearch();
		}
		this.requestUpdate();
		if (inputFocused && !nowVisible) this.updateComplete.then(() => {
			if (!this.isConnected || this.isQuickSearchDisplayed()) return;
			this.renderRoot.querySelector(".header-action-button, .pagination select, .pagination button, .viewport")?.focus();
		});
	}
	isQuickSearchDisplayed() {
		const config = this.engine.getConfig();
		return config.queryMode === "external" ? config.quickSearch.visible : this.quickSearchVisible;
	}
	set viewportHeight(value) {
		this.updateVirtualizer({ viewportHeight: Number(value) });
		this.requestUpdate();
	}
	set overscanCount(value) {
		this.updateVirtualizer({ overscan: Number(value) });
		this.requestUpdate();
	}
	set columnOverscanCount(value) {
		this.columnOverscan = Number(value);
		this.requestUpdate();
	}
	set virtualRowHeight(value) {
		this.rowHeight = Number(value);
		this.requestUpdate();
	}
	render() {
		const count = this.engine.getRowCount();
		const pagination = this.engine.getPagination();
		const external = this.engine.getConfig().queryMode === "external";
		const externalState = external ? this.engine.getExternalState() : null;
		const outOfRange = external && pagination.totalKnown && pagination.pageIndex > 0 && pagination.pageIndex >= pagination.pageCount;
		const externalStatus = externalState?.loading ? "Loading results." : externalState?.error ? externalState.error : outOfRange ? "Requested page is out of range. Choose a previous page." : count === 0 ? pagination.totalRows === 0 ? "No results." : "No rows on this page." : "";
		const pageSizeOptions = [
			25,
			50,
			100
		].includes(pagination.pageSize) ? [
			25,
			50,
			100
		] : [
			pagination.pageSize,
			25,
			50,
			100
		].sort((left, right) => left - right);
		const useVariableRows = this.hasCustomRowHeights();
		if (useVariableRows) {
			const rowSizes = this.getRowSizes();
			this.variableRowVirtualizer.setOptions({
				sizes: rowSizes,
				viewportSize: this.height,
				overscan: this.overscan
			});
		} else this.fixedRowVirtualizer.setOptions({
			rowHeight: this.rowHeight,
			viewportHeight: this.height,
			overscan: this.overscan
		});
		const range = useVariableRows ? this.variableRowVirtualizer.getState() : this.fixedRowVirtualizer.getState(count);
		const totalSize = range.totalSize;
		const intendedDisplayTotal = Math.min(totalSize, this.maxScrollableHeight);
		const totalSizeChanged = totalSize !== this.lastTotalSize;
		const displayTotal = !totalSizeChanged && this.lastDisplayTotal > 0 && this.lastDisplayTotal < intendedDisplayTotal ? this.lastDisplayTotal : intendedDisplayTotal;
		const virtualOffsetTop = range.offsetTop;
		const renderedSize = range.visibleSize;
		const bottomPadding = range.bottomPadding;
		const { displayBottomPadding, displayOffsetTop, displayScale } = calculateDisplayLayout({
			totalSize,
			displaySize: displayTotal,
			virtualOffsetTop,
			visibleSize: renderedSize,
			bottomPadding
		});
		this.lastTotalSize = totalSize;
		if (totalSizeChanged || !this.lastDisplayTotal) this.lastDisplayTotal = displayTotal;
		const safeStartIndex = Math.max(0, Math.min(range.startIndex, Math.max(0, count)));
		let renderedRowStart = safeStartIndex;
		const safeEndIndex = Math.max(safeStartIndex, Math.min(range.endIndex, count));
		let rows = this.engine.getVisibleRows(safeStartIndex, safeEndIndex);
		if (rows.length === 0 && count > 0) {
			const visibleCountFallback = Math.max(1, Math.ceil(this.height / Math.max(1, this.rowHeight)));
			const fallbackStart = Math.max(0, count - visibleCountFallback);
			const fallbackEnd = count;
			rows = this.engine.getVisibleRows(fallbackStart, fallbackEnd);
			renderedRowStart = fallbackStart;
		}
		const columns = this.getVisibleColumns();
		const columnWidths = columns.map((column) => this.getColumnWidth(column));
		const rowHeaderWidth = this.getRowHeaderWidth();
		this.columnVirtualizer.setOptions({
			sizes: columnWidths,
			viewportSize: Math.max(0, this.viewportWidth - rowHeaderWidth),
			overscan: this.columnOverscan
		});
		const columnRange = this.columnVirtualizer.getState();
		const visibleColumns = columns.slice(columnRange.startIndex, columnRange.endIndex);
		this.reconcileActiveCell(count, columns.length);
		const activeCellIsRendered = this.activeCell !== null && this.activeCell.rowIndex >= renderedRowStart && this.activeCell.rowIndex < renderedRowStart + rows.length && this.activeCell.columnIndex >= columnRange.startIndex && this.activeCell.columnIndex < columnRange.endIndex;
		this.renderedActiveCellId = activeCellIsRendered && this.activeCell ? this.getGridCellId(this.activeCell.rowIndex, this.activeCell.columnIndex) : null;
		if (!activeCellIsRendered || this.renderedRowStart !== renderedRowStart || this.renderedColumnStart !== columnRange.startIndex) this.shouldFocusViewport = this.gridCellHasFocus;
		this.renderedRowStart = renderedRowStart;
		this.renderedRowEnd = renderedRowStart + rows.length;
		this.renderedColumnStart = columnRange.startIndex;
		const visibleColumnWidths = columnWidths.slice(columnRange.startIndex, columnRange.endIndex);
		const gridTemplate = [
			...this.isRowHeaderVisible() ? [`${rowHeaderWidth}px`] : [],
			`${columnRange.leftPadding}px`,
			...visibleColumnWidths.map((width) => `${width}px`),
			`${columnRange.rightPadding}px`
		].join(" ");
		const columnGridTemplate = [
			`${columnRange.leftPadding}px`,
			...visibleColumnWidths.map((width) => `${width}px`),
			`${columnRange.rightPadding}px`
		].join(" ");
		const totalColumnWidth = columnRange.totalSize;
		const totalRowWidth = totalColumnWidth + rowHeaderWidth;
		const headerGridTemplate = this.isRowHeaderVisible() ? `${rowHeaderWidth}px minmax(0, 1fr) ${this.scrollbarWidth}px` : `minmax(0, 1fr) ${this.scrollbarWidth}px`;
		return b`
            <div
        class="shell"
        aria-busy=${external ? String(!!externalState?.loading) : A}
        style=${`--virtual-grid-template: ${gridTemplate}; --total-column-width: ${totalColumnWidth}px; --total-row-width: ${totalRowWidth}px; --row-header-width: ${rowHeaderWidth}px; --header-grid-template: ${headerGridTemplate}; --scrollbar-width: ${this.scrollbarWidth}px;`}
        @keydown=${this.handleShellKeyDown}
        >
        <p id=${`${this.gridId}-description`} class="screen-reader-only">${this.getScreenReaderDescription()}</p>
        ${this.screenReaderAnnouncements ? b`<div class="screen-reader-only" role="status" aria-live="polite" aria-atomic="true">${this.screenReaderMessage}</div>` : ""}
        ${this.isQuickSearchDisplayed() ? b`
              <div class="quick-search" role="search">
                <input
                  aria-label=${this.engine.getConfig().quickSearch.label}
                  aria-describedby=${this.engine.getConfig().quickSearch.description ? `${this.gridId}-quick-search-description` : A}
                  placeholder=${this.engine.getConfig().quickSearch.placeholder}
                  .value=${this.quickSearchDraft}
                  @input=${(event) => this.handleQuickSearchInput(event.target.value)}
                />
                <button type="button" @click=${() => this.clearQuickSearch()}>Clear</button>
                ${this.engine.getConfig().quickSearch.description ? b`<span class="quick-search-description" id=${`${this.gridId}-quick-search-description`}>${this.engine.getConfig().quickSearch.description}</span>` : ""}
              </div>
            ` : ""}
                        ${this.columnChooserOpen ? b`<div
                              class="column-chooser-dialog"
                              role="dialog"
                              aria-label="Columns"
                              style=${this.columnChooserPosition ? `left: ${this.columnChooserPosition.left}px; top: ${this.columnChooserPosition.top}px; right: auto;` : ""}
                            >
              <button class="column-chooser-close" type="button" aria-label="Close columns" @click=${() => this.closeColumnChooser(true)}>×</button>
              ${this.getResolvedColumns().map((column) => b`
                <label>
                  <input
                    type="checkbox"
                    .checked=${this.isColumnVisible(column.key)}
                    @change=${(event) => this.setColumnVisible(column.key, event.target.checked)}
                  />
                  ${column.header ?? column.key}
                </label>
              `)}
            </div>` : ""}
        <div class="header-shell">
          ${this.isRowHeaderVisible() ? b`
                                <div id=${this.getRowHeaderColumnHeaderId()} class="row-header-cell header-row-header" role="columnheader" aria-colindex="1">
                  ${this.hasCheckboxSelection() ? b`<input
                        class="selection-checkbox"
                        type="checkbox"
                        aria-label="Select all displayed rows"
                        .checked=${this.areAllDisplayedRowsSelected()}
                        .indeterminate=${this.hasPartiallySelectedDisplayedRows()}
                        ?disabled=${this.engine.getSelectableRowCount() === 0}
                        @change=${() => this.handleSelectAllRows()}
                      />` : b`<span>#</span>`}
                </div>
              ` : ""}
          <div class="header-clip">
                        <div
                            id=${this.getHeaderRowId()}
              class="header-column-row"
                            role="row"
              aria-rowindex="1"
              aria-owns=${this.isRowHeaderVisible() ? this.getRowHeaderColumnHeaderId() : void 0}
              style=${`grid-template-columns: ${columnGridTemplate}; transform: translateX(${-this.horizontalScrollLeft}px);`}
            >
              <div class="column-spacer" aria-hidden="true"></div>
              ${visibleColumns.map((column, columnIndex) => b`
                  <div
                    class=${this.getHeaderCellClass(column)}
                    role="columnheader"
                    aria-colindex=${this.getAriaColumnIndex(columnRange.startIndex + columnIndex)}
                    aria-sort=${this.getHeaderSortDirection(column.key)}
                    data-column-key=${column.key}
                    @pointerdown=${(event) => this.startColumnReorder(event, column)}
                    @click=${() => this.closeHeaderMenu()}
                  >
                    <span class="header-label">${column.header ?? column.key}</span>
                    ${this.isColumnFiltered(column.key) ? b`<span class="header-filter-indicator" aria-label="Filter active">●</span>` : ""}
                    <div class="header-actions" @click=${(event) => event.stopPropagation()}>
                      <button
                        class="header-action-button"
                        @click=${(event) => this.toggleHeaderMenu(column.key, event)}
                        aria-label="Show column actions"
                        aria-haspopup="dialog"
                        aria-controls=${this.getHeaderMenuId(column.key)}
                        aria-expanded=${String(this.activeHeaderMenu === column.key)}
                        type="button"
                      >⋯</button>
                                            ${this.activeHeaderMenu === column.key ? this.columnChooserOpen ? b`
                              <div id=${this.getHeaderMenuId(column.key)} class="header-menu column-chooser-menu ${columnIndex === 0 ? "header-menu-right" : ""}" role="dialog" aria-label="Columns" @click=${(event) => event.stopPropagation()}>
                                <button class="column-chooser-close" type="button" aria-label="Close columns" @click=${() => this.closeColumnChooser(true)}>×</button>
                                ${this.getResolvedColumns().map((column) => b`
                                  <label>
                                    <input
                                      type="checkbox"
                                      .checked=${this.isColumnVisible(column.key)}
                                      @change=${(event) => this.setColumnVisible(column.key, event.target.checked)}
                                    />
                                    ${column.header ?? column.key}
                                  </label>
                                `)}
                              </div>
                            ` : b`
                            <div id=${this.getHeaderMenuId(column.key)} class="header-menu ${columnIndex === 0 ? "header-menu-right" : ""}" role="dialog" aria-label=${`${column.header ?? column.key} column actions`} @click=${(event) => event.stopPropagation()}>
                              ${external ? "" : b`
                                <button type="button" @click=${() => this.toggleQuickSearch()}>
                                  ${this.quickSearchVisible ? "Hide Quick Search" : "Show Quick Search"}
                                </button>
                                <hr class="header-menu-divider" />
                              `}
                              ${column.sortable === false ? "" : b`
                                <button type="button" @click=${() => this.handleSortAscending(column.key)}>
                                  Sort Asc
                                </button>
                                <button type="button" @click=${() => this.handleSortDescending(column.key)}>
                                  Sort Desc
                                </button>
                                <button type="button" @click=${() => this.handleClearSort(column.key)}>
                                  Clear Sort
                                </button>
                              `}
                                                            <button type="button" @click=${(event) => this.toggleColumnChooser(event)}>
                                                              Columns
                                                            </button>
                              ${(() => {
			if (column.filterable === false) return "";
			const draft = this.getFilterDraft(column.key);
			const valueFree = this.isValueFreeFilter(draft.operator);
			return b`
                                  <div class="header-filter">
                                    <select
                                      aria-label="Filter operator"
                                      @change=${(event) => this.updateFilterDraft(column.key, { operator: event.target.value })}
                                    >
                                      ${FILTER_OPERATORS.map((operator) => b`
                                        <option
                                          value=${operator.value}
                                          ?selected=${operator.value === draft.operator}
                                        >${operator.label}</option>
                                      `)}
                                    </select>
                                    ${valueFree ? "" : b`<input
                                          aria-label="Filter value"
                                          .value=${String(draft.value ?? "")}
                                          @input=${(event) => this.updateFilterDraft(column.key, { value: event.target.value })}
                                        />`}
                                    <div class="header-filter-actions">
                                      <button type="button" @click=${() => this.applyHeaderFilter(column.key)}>
                                        Apply Filter
                                      </button>
                                      <button type="button" @click=${() => this.clearHeaderFilter(column.key)}>
                                        Clear Filter
                                      </button>
                                    </div>
                                  </div>
                                `;
		})()}
                              <hr class="header-menu-divider" />
                              <button type="button" @click=${() => this.handleBestFit(column.key)}>
                                Best Fit
                              </button>
                              <button type="button" @click=${() => this.handleBestFitAllColumns()}>
                                Best Fit All Columns
                              </button>
                            </div>
                          ` : ""}
                    </div>
                    <span
                      class="resize-handle"
                      aria-hidden="true"
                      @pointerdown=${(event) => this.startColumnResize(event, column)}
                    ></span>
                  </div>
                `)}
              <div class="column-spacer" aria-hidden="true"></div>
            </div>
          </div>
          <div class="header-gutter"></div>
        </div>
                ${visibleColumns.length === 0 ? b`<div class="column-chooser-empty">
              <button class="columns-button" type="button" @click=${(event) => this.toggleColumnChooser(event)}>Columns</button>
            </div>` : ""}
        <div class="viewport-frame">
                <div
                    class="viewport"
          role="grid"
          aria-multiselectable=${["multi-row", "multi-cell"].includes(this.engine.getConfig().selection.mode) ? "true" : A}
          aria-label=${this.ariaLabel || "Data grid"}
          aria-rowcount=${count + 1}
          aria-colcount=${columns.length + (this.isRowHeaderVisible() ? 1 : 0)}
          aria-activedescendant=${this.renderedActiveCellId ?? A}
          aria-describedby=${`${this.gridId}-description`}
          aria-owns=${this.getHeaderRowId()}
          style=${`--grid-height: ${this.height}px;`}
          tabindex="0"
          @scroll=${this.handleScroll}
          @focus=${this.handleViewportFocus}
          @focusin=${this.handleGridFocusIn}
          @focusout=${() => {
			this.gridCellHasFocus = false;
		}}

          @keydown=${this.handleKeyDown}
          @click=${() => this.closeHeaderMenu()}

        >
          <div style=${`height: ${displayTotal}px;`}>
            <div
              class="content"
              style=${`--offset-top: ${displayOffsetTop}px; padding-bottom: ${displayBottomPadding}px;`}
            >
              ${rows.map((row, index) => {
			const rowIndex = renderedRowStart + index;
			return i([
				this.completeRowRenderEpoch,
				this.targetedRowEpochs.get(rowIndex) ?? 0,
				rowIndex
			], () => {
				const height = this.getRowHeight(rowIndex);
				return b`
                                    <div
                    class=${this.getRowClass(rowIndex)}
                    role="row"
                    aria-rowindex=${rowIndex + 2}
                    aria-selected=${this.isRowSelectionMode() ? String(this.engine.isRowSelected(rowIndex)) : void 0}
                    style=${`height: ${height}px;`}
                    @mousedown=${this.handleRowMouseDown}
                    @click=${(event) => this.handleRowClick(event, rowIndex)}
                  >
                    ${this.renderRowHeader(rowIndex)}
                    <div class="column-spacer" aria-hidden="true"></div>
                    ${visibleColumns.map((column) => this.renderCell(column, row, rowIndex))}
                    <div class="column-spacer" aria-hidden="true"></div>
                  </div>
                `;
			});
		})}
            </div>
          </div>
        </div>
        ${external && externalStatus ? b`<div class=${externalState?.loading ? "external-status loading" : "external-status"} role=${externalState?.error ? "alert" : "status"} aria-atomic="true"><span class="external-status-label">${externalStatus}</span></div>` : A}
        </div>
        ${pagination.enabled ? b`
              <div class="pagination" role="navigation" aria-label="Pagination">
                <div class="pagination-summary">
                  <span>${pagination.totalKnown === false ? "Total unknown" : `${pagination.totalRows} rows`}</span>
                  <label>
                    Rows per page
                    <select
                      aria-label="Rows per page"
                      @change=${(event) => this.setPageSize(Number(event.target.value))}
                    >
                      ${pageSizeOptions.map((pageSize) => b`
                        <option value=${pageSize} ?selected=${pageSize === pagination.pageSize}>
                          ${pageSize}
                        </option>
                      `)}
                    </select>
                  </label>
                </div>
                <div class="pagination-navigation">
                  <span>${this.getPageLabel()}</span>
                  <button
                    type="button"
                    ?disabled=${pagination.pageIndex === 0}
                    @click=${() => this.setPage(pagination.pageIndex - 1)}
                  >Previous</button>
                  <button
                    type="button"
                    ?disabled=${pagination.totalKnown === false ? !pagination.hasMore : pagination.pageCount === 0 || pagination.pageIndex >= pagination.pageCount - 1}
                    @click=${() => this.setPage(pagination.pageIndex + 1)}
                  >Next</button>
                </div>
              </div>
            ` : ""}
      </div>
    `;
	}
};
if (!customElements.get("yc-grid")) customElements.define("yc-grid", DataGrid);
//#endregion
//#region src/gridBindings.ts
var synchronizedInputs = /* @__PURE__ */ new WeakMap();
function supportsDeclarations(grid) {
	return typeof grid.inferColumns === "boolean" && typeof grid.updateColumnSchema === "function";
}
function captureValue(key, value) {
	if (key === "columns") return value.map((column) => ({ ...column }));
	if (key !== "config" || !value) return value;
	const config = value;
	return {
		...config,
		selection: config.selection && { ...config.selection },
		rowHeader: config.rowHeader && { ...config.rowHeader },
		pagination: config.pagination && { ...config.pagination }
	};
}
function syncGridInputs(grid, inputs) {
	const state = synchronizedInputs.get(grid) ?? {
		comparisons: {},
		values: {},
		uncertain: /* @__PURE__ */ new Set()
	};
	synchronizedInputs.set(grid, state);
	const effective = {
		...Object.fromEntries([...state.uncertain].filter((key) => key in state.values && !(key in inputs)).map((key) => [key, state.values[key]])),
		...inputs
	};
	const previous = { ...state.comparisons };
	const captured = { ...state.values };
	const touched = /* @__PURE__ */ new Set();
	try {
		const declarative = effective.declarativeColumns ?? previous.declarativeColumns === true;
		const extended = supportsDeclarations(grid) ? grid : void 0;
		if (declarative && !extended) throw new Error("LitGrid declarative columns require inferColumns and updateColumnSchema support.");
		const keyInput = "columnStateStorageKey" in effective ? effective.columnStateStorageKey : previous.columnStateStorageKey;
		const storageKey = typeof keyInput === "string" && keyInput.trim() ? keyInput : null;
		if (declarative && extended) {
			const columns = effective.columns ?? captured.columns;
			if (columns && (effective.columns !== void 0 || state.uncertain.has("columns") || state.uncertain.has("columnStateStorageKey") || grid.columnStateStorageKey !== storageKey)) {
				touched.add("columns");
				touched.add("columnStateStorageKey");
				const applyOrder = effective.columnOrderChanged === true || state.uncertain.has("columnOrderChanged");
				if (applyOrder) touched.add("columnOrderChanged");
				const snapshot = columns.map((column) => ({ ...column }));
				extended.updateColumnSchema(columns, applyOrder, storageKey);
				captured.columns = snapshot;
			}
		} else if (effective.columns !== void 0) {
			touched.add("columns");
			const snapshot = effective.columns.map((column) => ({ ...column }));
			const previousColumns = captured.columns;
			if (extended && (snapshot.some((column) => column.align !== void 0) || previousColumns?.some((column) => column.align !== void 0))) {
				const orderChanged = !!previousColumns && (previousColumns.length !== snapshot.length || previousColumns.some((column, index) => column.key !== snapshot[index].key));
				extended.updateColumnSchema(effective.columns, orderChanged, storageKey);
			} else grid.columns = effective.columns;
			captured.columns = snapshot;
		}
		if (extended && (previous.declarativeColumns !== declarative || state.uncertain.has("declarativeColumns"))) {
			touched.add("declarativeColumns");
			extended.inferColumns = !declarative;
		}
		previous.declarativeColumns = declarative;
		captured.declarativeColumns = declarative;
		captured.columnStateStorageKey = storageKey;
		const { data: _, columns: __, declarativeColumns: ___, columnOrderChanged: ____, externalState, ...scalars } = effective;
		const values = {
			...scalars,
			columnStateStorageKey: storageKey
		};
		const propertyNames = {
			height: "viewportHeight",
			rowHeight: "virtualRowHeight",
			overscan: "overscanCount",
			columnOverscan: "columnOverscanCount"
		};
		for (const [key, input] of Object.entries(values)) {
			if (key === "columnStateStorageKey" && declarative) {
				previous[key] = storageKey;
				continue;
			}
			const value = key === "columnStateStorageKey" ? input ?? null : input;
			const config = key === "config" ? input : void 0;
			const comparison = config ? JSON.stringify([
				config.queryMode ?? "local",
				config.selection?.mode ?? "none",
				config.selection?.checkboxes ?? false,
				config.selection?.rowKey,
				config.selection?.scopeKey,
				config.rowHeader?.enabled ?? false,
				config.rowHeader?.width ?? 56,
				config.pagination?.enabled ?? false,
				Number.isFinite(config.pagination?.pageSize) && config.pagination.pageSize > 0 ? Math.max(1, Math.floor(config.pagination.pageSize)) : 50,
				Number.isFinite(config.pagination?.pageIndex) && config.pagination.pageIndex >= 0 ? Math.floor(config.pagination.pageIndex) : 0
			]) : value;
			if (!(key in previous) || previous[key] !== comparison || state.uncertain.has(key)) {
				touched.add(key);
				if (!Reflect.set(grid, propertyNames[key] ?? key, value)) throw new TypeError("LitGrid could not set " + key + ".");
				previous[key] = comparison;
			}
			captured[key] = captureValue(key, value);
		}
		if ("externalState" in effective && (previous.externalState !== externalState || state.uncertain.has("externalState"))) {
			touched.add("externalState");
			grid.externalState = externalState ?? null;
			previous.externalState = externalState;
			captured.externalState = externalState;
		}
		if (effective.data !== void 0) {
			touched.add("data");
			grid.data = effective.data;
			captured.data = effective.data;
		}
		state.comparisons = previous;
		state.values = captured;
		for (const key of touched) state.uncertain.delete(key);
		if (!declarative && touched.has("columns")) state.uncertain.delete("columnOrderChanged");
	} catch (error) {
		for (const key of touched) state.uncertain.add(key);
		throw error;
	}
}
//#endregion
//#region src/index.ts
var activeListeners = /* @__PURE__ */ new WeakMap();
function requireGrid(element) {
	if (!element || typeof element.getRowHeight !== "function") throw new Error("LitGrid is not available before the Blazor component is mounted.");
	return element;
}
function initGrid(element, dotNetHelper, inputs) {
	const grid = requireGrid(element);
	disposeGrid(element);
	const onQueryChange = (event) => {
		if (event.target === grid) dotNetHelper.invokeMethodAsync("HandleQueryChange", event.detail);
	};
	grid.addEventListener("query-change", onQueryChange);
	const onSelectionChange = (event) => {
		if (event.target === grid) dotNetHelper.invokeMethodAsync("HandleSelectionChange", event.detail);
	};
	const onStateChange = (event) => {
		const detail = event.detail;
		dotNetHelper.invokeMethodAsync("HandleColumnStateChange", detail);
	};
	const onReorder = (event) => {
		const detail = event.detail;
		dotNetHelper.invokeMethodAsync("HandleColumnReorder", detail);
	};
	const onVisibilityChange = (event) => {
		const detail = event.detail;
		dotNetHelper.invokeMethodAsync("HandleColumnVisibilityChange", detail);
	};
	grid.addEventListener("column-state-change", onStateChange);
	grid.addEventListener("selection-change", onSelectionChange);
	grid.addEventListener("column-reorder", onReorder);
	grid.addEventListener("column-visibility-change", onVisibilityChange);
	activeListeners.set(element, {
		onQueryChange,
		onSelectionChange,
		onStateChange,
		onReorder,
		onVisibilityChange
	});
	syncGridInputs(grid, inputs);
}
function updateInputs(element, inputs) {
	syncGridInputs(requireGrid(element), inputs);
}
function disposeGrid(element) {
	const listeners = activeListeners.get(element);
	if (listeners && element) {
		element.removeEventListener("query-change", listeners.onQueryChange);
		element.removeEventListener("column-state-change", listeners.onStateChange);
		element.removeEventListener("selection-change", listeners.onSelectionChange);
		element.removeEventListener("column-reorder", listeners.onReorder);
		element.removeEventListener("column-visibility-change", listeners.onVisibilityChange);
		activeListeners.delete(element);
	}
}
function getRowHeight(element, rowIndex) {
	return requireGrid(element).getRowHeight(rowIndex);
}
function getColumnWidth(element, column) {
	return requireGrid(element).getColumnWidth(column);
}
function setRowHeight(element, rowIndex, height) {
	requireGrid(element).setRowHeight(rowIndex, height);
}
function resetRowHeight(element, rowIndex) {
	requireGrid(element).resetRowHeight(rowIndex);
}
function resetAllRowHeights(element) {
	requireGrid(element).resetAllRowHeights();
}
function setColumnWidth(element, columnKey, width) {
	requireGrid(element).setColumnWidth(columnKey, width);
}
function resetColumnWidth(element, columnKey) {
	requireGrid(element).resetColumnWidth(columnKey);
}
function resetAllColumnWidths(element) {
	requireGrid(element).resetAllColumnWidths();
}
function moveColumn(element, columnKey, targetIndex) {
	requireGrid(element).moveColumn(columnKey, targetIndex);
}
function getColumnOrder(element) {
	return requireGrid(element).getColumnOrder();
}
function setColumnOrder(element, columnKeys) {
	requireGrid(element).setColumnOrder(columnKeys);
}
function resetColumnOrder(element) {
	requireGrid(element).resetColumnOrder();
}
function setColumnVisible(element, columnKey, visible) {
	requireGrid(element).setColumnVisible(columnKey, visible);
}
function isColumnVisible(element, columnKey) {
	return requireGrid(element).isColumnVisible(columnKey);
}
function getVisibleColumnKeys(element) {
	return requireGrid(element).getVisibleColumnKeys();
}
function resetColumnVisibility(element) {
	requireGrid(element).resetColumnVisibility();
}
function getColumnState(element) {
	return requireGrid(element).getColumnState();
}
function setColumnState(element, state) {
	requireGrid(element).setColumnState(state);
}
function resetColumnState(element) {
	requireGrid(element).resetColumnState();
}
function bestFitColumn(element, columnKey) {
	return requireGrid(element).bestFitColumn(columnKey);
}
function bestFitAllColumns(element) {
	return requireGrid(element).bestFitAllColumns();
}
function copySelectedCells(element) {
	return requireGrid(element).copySelectedCells();
}
function copySelectedRows(element) {
	return requireGrid(element).copySelectedRows();
}
function setQuickSearch(element, query) {
	requireGrid(element).setQuickSearch(query);
}
function clearQuickSearch(element) {
	requireGrid(element).clearQuickSearch();
}
function getQuickSearch(element) {
	return requireGrid(element).getQuickSearch();
}
function setFilter(element, filter) {
	requireGrid(element).setFilter(filter);
}
function clearFilter(element, columnKey) {
	requireGrid(element).clearFilter(columnKey);
}
function getFilters(element) {
	return requireGrid(element).getFilters();
}
function setPage(element, pageIndex) {
	requireGrid(element).setPage(pageIndex);
}
function setPageSize(element, pageSize) {
	requireGrid(element).setPageSize(pageSize);
}
function getPagination(element) {
	const pagination = requireGrid(element).getPagination();
	return {
		...pagination.totalKnown !== void 0 ? {
			totalKnown: pagination.totalKnown,
			hasMore: pagination.hasMore
		} : {},
		enabled: pagination.enabled,
		pageIndex: pagination.pageIndex,
		pageSize: pagination.pageSize,
		totalPages: pagination.pageCount,
		totalRows: pagination.totalRows
	};
}
function getTotalRowCount(element) {
	return requireGrid(element).getTotalRowCount();
}
function getQuery(element) {
	return requireGrid(element).getQuery();
}
function refreshQuery(element) {
	requireGrid(element).refreshQuery();
}
function refreshRow(element, key, options) {
	const grid = requireGrid(element);
	if (!grid.refreshRow) throw new Error("LitGrid row refresh requires matching Web Component assets.");
	return grid.refreshRow(key, options);
}
function refreshRows(element, keys, options) {
	const grid = requireGrid(element);
	if (!grid.refreshRows) throw new Error("LitGrid row refresh requires matching Web Component assets.");
	return grid.refreshRows(keys, options);
}
function refreshRange(element, range, options) {
	const grid = requireGrid(element);
	if (!grid.refreshRange) throw new Error("LitGrid row refresh requires matching Web Component assets.");
	return grid.refreshRange(range, options);
}
function setExternalState(element, state) {
	return requireGrid(element).setExternalState(state);
}
function sortBy(element, key, direction) {
	requireGrid(element).sortBy(key, direction);
}
function clearSort(element) {
	requireGrid(element).clearSort();
}
function selectRow(element, rowIndex, intent) {
	requireGrid(element).selectRow(rowIndex, intent);
}
function selectAllRows(element) {
	requireGrid(element).selectAllRows();
}
function selectRowByKey(element, key, intent) {
	return requireGrid(element).selectRowByKey(key, intent);
}
function getSelectionSnapshot(element) {
	return requireGrid(element).getSelectionSnapshot();
}
function clearSelection(element) {
	requireGrid(element).clearSelection();
}
function getSelection(element) {
	const selection = requireGrid(element).getSelection();
	const selectedRowIndices = [...selection.rowIndexes];
	const selectedCells = [...selection.cells].map((cellKey) => {
		const separatorIndex = cellKey.indexOf(":");
		return {
			rowIndex: Number(cellKey.slice(0, separatorIndex)),
			columnKey: cellKey.slice(separatorIndex + 1)
		};
	});
	const cell = selection.rowIndex !== null && selection.columnKey !== null ? {
		rowIndex: selection.rowIndex,
		columnKey: selection.columnKey
	} : null;
	return {
		mode: selection.mode,
		rowIndex: selection.rowIndex,
		selectedRowIndices,
		cell,
		selectedCells
	};
}
function isRowSelected(element, rowIndex) {
	return requireGrid(element).isRowSelected(rowIndex);
}
function isCellSelected(element, rowIndex, columnKey) {
	return requireGrid(element).isCellSelected(rowIndex, columnKey);
}
//#endregion
export { bestFitAllColumns, bestFitColumn, clearFilter, clearQuickSearch, clearSelection, clearSort, copySelectedCells, copySelectedRows, disposeGrid, getColumnOrder, getColumnState, getColumnWidth, getFilters, getPagination, getQuery, getQuickSearch, getRowHeight, getSelection, getSelectionSnapshot, getTotalRowCount, getVisibleColumnKeys, initGrid, isCellSelected, isColumnVisible, isRowSelected, moveColumn, refreshQuery, refreshRange, refreshRow, refreshRows, resetAllColumnWidths, resetAllRowHeights, resetColumnOrder, resetColumnState, resetColumnVisibility, resetColumnWidth, resetRowHeight, selectAllRows, selectRow, selectRowByKey, setColumnOrder, setColumnState, setColumnVisible, setColumnWidth, setExternalState, setFilter, setPage, setPageSize, setQuickSearch, setRowHeight, sortBy, syncGridInputs, updateInputs };

//# sourceMappingURL=litgrid-blazor.js.map