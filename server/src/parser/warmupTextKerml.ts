/**
 * A KerML warm-up text that exercises the KerML grammar's main constructs
 * (KerML 8.2), as written in models: declarations with and without prefixes,
 * names, specializations, multiplicities, feature values, expressions and
 * standalone relationships. Parsing it, next to the standard library's KerML
 * files, populates the KerML parser's DFA for its build-time snapshot.
 */
export const KERML_WARMUP_TEXT = `
package WarmUp {
    public import ScalarValues::*;
    private import Base::Anything;
    public import all Links::**;
    private import Occurrences::*::**;
    public import Pkg::*[@Meta];
    private alias Str for ScalarValues::String;
    alias Int for ScalarValues::Integer { doc /* alias doc */ }

    doc /* package doc */
    comment c1 /* a comment */
    comment about Base /* about */
    comment locale "en_US" /* localised */
    /* plain comment */

    namespace N {
        classifier InN;
    }
    library package Lib {
        type T :> Base::Anything;
    }
    standard library package StdLib {
        datatype DT;
    }

    type T1 :> Base::Anything;
    type T2 specializes T1;
    abstract type T3 :> T1, T2;
    type T4 conjugates T1;
    type T5 ~ T1 disjoint from T2;
    type T6 :> T1 disjoint from T2, T3;
    type T7 :> T1 unions T1, T2;
    type T8 :> T1 intersects T1, T2;
    type T9 :> T1 differences T1, T2;
    type <t10> T10 [0..*] :> T1;
    type 'quoted name' specializes T1 { feature q; }
    type all T11 :> T1;

    classifier C;
    classifier C1 :> C;
    classifier C2 specializes C, C1 {
        feature f1 : C;
    }
    classifier <c3> C3 :> C disjoint from C1;
    abstract classifier C4;
    classifier ;
    classifier C5 { }
    classifier C6 conjugates C;
    classifier C7 ~ C;
    classifier C8 [1] :> C;
    classifier all C9 :> C;

    class Cl;
    class Cl1 :> Cl;
    abstract class Cl2 specializes Cl {
        feature a : C;
        composite feature b : C [1];
        portion feature p : Cl;
    }
    struct S;
    struct S1 :> S { var feature v : C; }
    datatype D;
    datatype D1 :> D;
    assoc A {
        end feature e1 : C;
        end feature e2 : C;
    }
    assoc struct AS {
        end [1] feature x : C;
        end [0..*] feature y : C;
    }
    behavior B;
    behavior B1 :> B {
        in x : C;
        out y : C;
        inout z : C;
        step s1 : B;
        step s2 : B;
        succession first s1 then s2;
    }
    function F {
        in x : D;
        return r : D;
    }
    function F1 :> F {
        in x : D;
        return : D;
        x
    }
    predicate P {
        in x : D;
        x == x
    }
    interaction I {
        end feature a;
        end feature b;
    }
    metaclass M;
    metaclass M1 :> M {
        feature annotatedElement : C;
    }

    feature f;
    feature f2 : C;
    feature f3 : C [1];
    feature f4 : C [0..*] ordered nonunique;
    feature f5 : C, D;
    feature f6 typed by C;
    feature f7 :> f2;
    feature f8 subsets f2;
    feature f9 :>> f2;
    feature f10 redefines f2;
    feature f11 ::> f2;
    feature f12 references f2;
    feature f13 crosses f2;
    feature f14 = 1;
    feature f15 := 2;
    feature f16 default = 3;
    feature f17 default 4;
    feature f18 : D = f14 + f15 * 2 - 1;
    feature f19 inverse of f2;
    feature f20 featured by C;
    feature f21 chains f2.f1;
    feature f22 [1];
    feature <f23> f23;
    abstract feature f24;
    derived feature f26;
    const feature f27;
    var feature f28;
    end feature f29;
    in feature f30;
    out feature f31;
    inout feature f32;
    private feature f33;
    protected feature f34;
    public feature f35;
    feature f36 : C { feature sub : D; }
    feature : C;
    feature :>> f2;

    expr e1 = 1 + 2;
    expr e2 : D { 1 }
    bool b1 { true }
    inv i1 { f14 > 0 }
    inv false i2 { f14 < 0 }
    step st1 : B;
    connector cn1 : A from f2 to f3;
    connector f2 to f3;
    connector cn2 from f2 to f3;
    connector cn3 (f2, f3, f4);
    binding bd1 of f2 = f3;
    binding f2 = f3;
    succession sc1 first f2 then f3;
    succession first f2 then f3;
    flow fl1 of payload : D from f2.x to f3.y;
    flow f2.x to f3.y;
    succession flow sf1 from f2.x to f3.y;

    feature x1 = if f14 > 0 ? 1 else 2;
    feature x2 = f14 >= 1 and f14 <= 10 or not true;
    feature x3 = f14 != 1 xor f14 == 2;
    feature x4 = (1, 2, 3);
    feature x5 = f2.f1;
    feature x6 = f2#(1);
    feature x7 = f2->collect {in x; x};
    feature x8 = F(1);
    feature x9 = F(x = 1);
    feature x10 = f2 istype C;
    feature x11 = f2 hastype C;
    feature x12 = f2 @ C;
    feature x13 = f2 as C;
    feature x14 = f2 meta C;
    feature x15 = "string";
    feature x16 = 3.14;
    feature x17 = 1.5E3;
    feature x18 = null;
    feature x19 = -f14 ** 2 % 3 / 4;
    feature x20 = f2 ?? f3;
    feature x21 = f2 implies f3;
    feature x22 = 1..10;
    feature x23 = f2 === f3 or f2 !== f3;
    feature x24 = all C;
    feature x25 = f2.?{in x; true};
    feature x26 = new C();
    feature x27 = {in x; x + 1};
    feature x28 = f2 | f3 & f4;
    feature x29 = ~f2;
    feature x30 = f2.metadata;

    metadata M about f2;
    @M;
    #M feature f37;
    metadata md : M { feature annotatedElement = f2; }
    filter @M;

    specialization Sp subtype C1 specializes C;
    specialization subtype C2 :> C;
    subtype C1 specializes C;
    subclassifier C3 specializes C;
    conjugation Cj conjugate T4 conjugates T1;
    disjoining Dj disjoint T6 from T1;
    typing f6 typed by C;
    subset f8 subsets f2;
    redefinition f10 redefines f2;
    featuring f20 by C;
    inverting Inv inverse f19 of f2;
    inverse f19 of f2;
    dependency Dp from f2 to f3;
    rep r1 language "text" /* representation */
}
`;
