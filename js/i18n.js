// ================= اللغة: العربية أو الفرنسية =================
// بيانات المخطط لا تتغير مع اللغة، وإنما طريقة عرضها فقط
(function () {
"use strict";

let lang = "ar";
try { lang = localStorage.getItem("flowchartDZ_lang") === "fr" ? "fr" : "ar"; } catch { /* العربية */ }

const FR = {
    "محرر المخططات الانسيابية - برمجة الأستاذ جحا عبد السلام": "Éditeur d'organigrammes - par le professeur Djeha Abdesselam",
    "Flowchart DZ - محرر المخططات الانسيابية": "Flowchart DZ - Éditeur d'organigrammes",
    "مشروع جديد": "Nouveau", "حفظ": "Enregistrer", "تصدير المشروع": "Exporter", "فتح مشروع": "Ouvrir",
    "ترجمة إلى خوارزمية": "Traduire en algorithme", "اسم المشروع": "Nom du projet",
    "مخططي الأول": "Mon premier organigramme", "مخطط جديد": "Nouvel organigramme", "مخططي": "Mon organigramme",
    "عناصر المخطط": "Formes", "اسحب الشكل المطلوب وأسقطه على نقطة الوصل الدائرية.": "Glissez une forme et déposez-la sur un point rond.",
    "بداية / نهاية": "Début / Fin", "معالجة": "Traitement", "إدخال / إخراج": "Entrée / Sortie", "اختبار / شرط": "Test / Condition",
    "تكرار POUR": "Boucle POUR", "أدوات": "Outils", "ربط عنصرين بسهم": "Relier deux formes",
    "حذف العنصر المحدد": "Supprimer la sélection", "مسح مساحة العمل": "Tout effacer", "طريقة الربط": "Comment relier",
    "فعّل أداة الربط، ثم اختر العنصر الأول وبعده العنصر الثاني.": "Activez l'outil, puis choisissez la première forme et la seconde.",
    "مساحة الرسم": "Zone de dessin", "جاهز للرسم": "Prêt", "تصغير": "Réduire", "تكبير": "Agrandir", "إعادة العرض": "Recentrer",
    "خطوة واحدة": "Pas à pas", "تنفيذ": "Exécuter", "إيقاف": "Arrêter",
    "ابدأ بإنشاء مخططك الانسيابي": "Créez votre organigramme", "أضف شكلاً من القائمة الجانبية": "Ajoutez une forme depuis le menu",
    "نتائج التنفيذ": "Résultats", "مسح النتائج": "Effacer", "ستظهر هنا قيم المتغيرات ورسائل الإخراج أثناء تنفيذ المخطط.": "Les variables et les sorties s'affichent ici pendant l'exécution.",
    "انقر مرتين على أي شكل لتعديل محتواه.": "Double-cliquez sur une forme pour modifier son contenu.",
    "خصائص العنصر": "Propriétés", "اختر عنصراً من مساحة الرسم لعرض خصائصه.": "Sélectionnez une forme pour voir ses propriétés.",
    "نوع العملية": "Type d'opération", "إدخال": "Entrée (Lire)", "إخراج": "Sortie (Écrire)", "المحتوى": "Contenu",
    "اكتب المحتوى هنا...": "Saisissez le contenu...", "💡 ملاحظة: رموز المقارنة": "💡 Opérateurs de comparaison",
    "يساوي": "égal", "لا يساوي": "différent", "أكبر من": "supérieur", "أصغر من": "inférieur",
    "أكبر من أو يساوي": "supérieur ou égal", "أصغر من أو يساوي": "inférieur ou égal", "مثال:": "Exemple :",
    "نوع العنصر": "Type de forme", "أمثلة للتنفيذ:": "Exemples :", "الإدخال: A أو A,B": "Entrée : A ou A,B",
    "الإخراج: \"مرحبا\"": "Sortie : \"Bonjour\"", "الإخراج: \"النتيجة =\", A+B": "Sortie : \"Somme =\", A+B",
    "المعالجة: Z ← A+B": "Traitement : Z ← A+B", "القرار: A > 5": "Condition : A > 5",
    "إعداد حلقة POUR": "Boucle POUR", "اسم العداد": "Compteur", "مثلاً i": "par ex. i",
    "القيمة الابتدائية (العداد ← القيمة)": "Valeur initiale (compteur ← valeur)", "القيمة النهائية": "Valeur finale",
    "قيمة الخطوة (Pas)": "Pas", "استخدم قيمة موجبة للزيادة وسالبة للنقصان.": "Pas positif pour augmenter, négatif pour diminuer.",
    "إلغاء": "Annuler", "تأكيد": "Valider", "مسح": "Effacer", "قيمة المتغير": "Valeur de la variable",
    "اسحب شكلاً من القائمة لإدراجه هنا": "Glissez une forme ici pour l'insérer",
    "نعم": "Oui", "لا": "Non", "جسم التكرار": "Corps", "خروج": "Sortie",
    "بداية": "Début", "نهاية": "Fin", "عملية": "Traitement", "هل الشرط محقق؟": "Condition ?", "إقرأ": "Lire", "أكتب": "Écrire",
    "اكتب العملية مثل A = B + 5": "Ex. : A ← B + 5", "اكتب الشرط مثل A > B": "Ex. : A > B",
    // رسائل
    "اسم العداد غير صالح": "Nom de compteur invalide", "يرجى إدخال القيمة الابتدائية والنهائية والخطوة": "Saisissez la valeur initiale, la valeur finale et le pas",
    "قيمة الخطوة لا يمكن أن تكون صفراً": "Le pas ne peut pas être nul", "تم إعداد تعليمة POUR بنجاح": "Boucle POUR configurée",
    "مشروع جديد: اسحب شكلاً إلى نقطة الوصل لإدراجه": "Nouveau projet : glissez une forme sur un point",
    "تم تحديد السهم. اضغط على حذف العنصر المحدد.": "Flèche sélectionnée. Cliquez sur Supprimer.",
    "اسحب شكلاً من القائمة الجانبية إلى هذه النقطة": "Glissez une forme sur ce point",
    "اختر نقطة الخروج المناسبة من الشكل أولاً.": "Choisissez d'abord la sortie de la forme.", "هذا المخرج مرتبط بالفعل.": "Cette sortie est déjà reliée.",
    "تم ربط العنصرين بنجاح": "Formes reliées", "اختر نقطة الخروج من الشكل.": "Choisissez une sortie de la forme.",
    "اختر الشكل الذي تريد ربطه بهذا العنصر.": "Choisissez la forme à relier.",
    "تم إدراج POUR. اضبط قيم الحلقة ثم اربط جسم التكرار.": "POUR inséré. Réglez la boucle puis reliez son corps.",
    "اكتب النص الذي سيظهر داخل الشكل:": "Texte de la forme :", "أدخل قيم حلقة POUR": "Saisissez les valeurs de la boucle",
    "أضيف شكل جديد. لإدراجه بين شكلين اسحبه إلى نقطة الوصل.": "Forme ajoutée. Glissez-la sur un point pour l'insérer.",
    "تم حذف السهم دون حذف الأشكال": "Flèche supprimée", "تم حذف العنصر المحدد": "Forme supprimée",
    "هل تريد مسح جميع العناصر والروابط؟": "Effacer toutes les formes et les flèches ?", "مساحة العمل فارغة": "Zone de dessin vide",
    "اكتب العملية بالشكل: B ← A * 2": "Écrivez : B ← A * 2", "اكتب العملية بالشكل: B = A * 2": "Écrivez : B ← A * 2",
    "حلقة POUR تحتاج إلى رابطين: جسم التكرار وخروج.": "La boucle POUR doit avoir deux flèches : Corps et Sortie.",
    "اسم العداد غير محدد.": "Compteur non défini.", "قيم حلقة POUR يجب أن تكون أعداداً صحيحة.": "Les valeurs de POUR doivent être des entiers.",
    "قيمة خطوة العداد لا يمكن أن تكون صفراً.": "Le pas ne peut pas être nul.",
    "تجاوزت الحلقة الحد الأقصى المسموح به من التكرارات.": "La boucle dépasse le nombre d'itérations autorisé.",
    "انتهت حلقة POUR.": "Fin de la boucle POUR.", "شكل البداية غير مرتبط": "La forme Début n'est pas reliée",
    "اكتب أسماء المتغيرات في خانة المحتوى": "Écrivez les noms des variables", "تم إلغاء الإدخال": "Saisie annulée",
    "شكل القراءة غير مرتبط بالعنصر الموالي": "La forme Lire n'est pas reliée à la suivante",
    "اكتب المحتوى المراد عرضه": "Écrivez ce qu'il faut afficher", "الشرط يجب أن يكون منطقياً (مثل x > 0)": "La condition doit être logique (ex. : x > 0)",
    "يجب ربط مخرجي نعم ولا للشرط": "Reliez les sorties Oui et Non", "تم إيقاف الإدخال": "Saisie arrêtée",
    "لا توجد نقطة بداية في المخطط": "Aucune forme Début", "بدء تنفيذ المخطط…": "Début de l'exécution…",
    "تعذر العثور على العنصر التالي": "Forme suivante introuvable", "✓ انتهى تنفيذ المخطط بنجاح": "✓ Exécution terminée",
    "تم إيقاف التنفيذ أو انتهى": "Exécution arrêtée ou terminée", "جارٍ تنفيذ المخطط…": "Exécution en cours…",
    "تنفيذ خطوة واحدة": "Exécution pas à pas", "تم إلغاء أداة الربط": "Outil de liaison désactivé",
    "اختر نقطة الخروج من القرار أو POUR، أو اختر شكلاً عادياً.": "Choisissez une sortie de condition ou de POUR, ou une forme simple.",
    "تم حفظ المشروع على هذا الجهاز": "Projet enregistré sur cet appareil",
    "إنشاء مشروع جديد؟ سيتم استبدال المخطط الحالي.": "Créer un nouveau projet ? L'organigramme actuel sera remplacé.",
    "ملف المشروع غير صالح": "Fichier de projet invalide", "بيانات العناصر غير صحيحة": "Données des formes invalides",
    "بعض الروابط تشير إلى عناصر غير موجودة": "Certaines flèches pointent vers des formes absentes",
    "سيتم استبدال المشروع الحالي بالمشروع المستورد. هل تريد المتابعة؟": "Le projet actuel sera remplacé. Continuer ?",
    "تم استيراد المشروع وفتحه بنجاح": "Projet importé", "تعذر قراءة المشروع المحفوظ": "Lecture du projet enregistré impossible",
    // الترجمة إلى خوارزمية
    "اكتب الشرط داخل الشكل": "Écrivez la condition dans la forme", "المخطط غير مهيكل: تتقاطع فيه المسارات أو الحلقات": "Organigramme non structuré : chemins ou boucles croisés",
    "تعذر التعرف على نوع الحلقة": "Type de boucle non reconnu", "أكمل محتوى الإدخال أو الإخراج": "Complétez le contenu de l'entrée ou de la sortie",
    "الخوارزمية بالفرنسية": "Algorithme", "إغلاق": "Fermer", "الخوارزمية": "Algorithme",
    "يمكنك تعديل النص قبل نسخه. راجع أنواع المتغيرات (Entier / Réel).": "Vous pouvez modifier le texte. Vérifiez les types (Entier / Réel).",
    "تنزيل ملف نصي": "Télécharger (.txt)", "نسخ": "Copier", "تم نسخ الخوارزمية": "Algorithme copié",
    // النقر المزدوج وسهم التكرار
    "انقر مرتين على الشكل للكتابة فيه": "Double-cliquez sur la forme pour écrire", "إقرأ": "Lire", "أكتب": "Écrire",
    "تأكيد": "Valider", "إلغاء": "Annuler", "مثلاً: S ← S + i": "Exemple : S ← S + i", "مثلاً: x > 0": "Exemple : x > 0",
    'مثلاً: "S = ", S': 'Exemple : "S = ", S', "مثلاً: a, b": "Exemple : a, b",
    "سهم التكرار جزء من حلقة POUR ولا يُحذف": "La flèche de répétition fait partie de la boucle POUR",
    "تم إدراج POUR. اضبط قيم الحلقة، ثم اسحب الأشكال إلى + على سهم التكرار.": "POUR insérée. Réglez la boucle, puis déposez les formes sur le + de la flèche de répétition.",
    "القيمة عدد، أو متغير معرَّف قبل الحلقة مثل n، أو عبارة مثل n-1. ويمكنك استعمال العداد داخل أشكال الحلقة. الخطوة السالبة للنقصان.": "La valeur est un nombre, une variable définie avant la boucle (ex. n) ou une expression (n-1). Le compteur est utilisable dans les formes de la boucle. Un pas négatif décompte.",
    // محرك الحساب
    "القسمة على صفر غير ممكنة": "Division par zéro impossible", "لا يوجد جذر تربيعي لعدد سالب": "Pas de racine carrée d'un nombre négatif",
    "نتيجة حسابية غير معرّفة أو كبيرة جداً": "Résultat indéfini ou trop grand", "الإشارة تسبق عدداً فقط": "Le signe ne précède qu'un nombre",
    "«NON» تسبق شرطاً منطقياً فقط": "« NON » ne précède qu'une condition"
};

// رسائل تحتوي على أجزاء متغيرة
const RULES = [
    [/^خطأ: (.*)$/s, m => `Erreur : ${tr(m[1])}`],
    [/^تعذرت الترجمة: (.*)$/s, m => `Traduction impossible : ${tr(m[1])}`],
    [/^(.*) \(الشكل: «(.*)»\)$/s, m => `${tr(m[1])} (forme : « ${tr(m[2])} »)`],
    [/^تعذر استيراد المشروع: (.*)$/s, m => `Importation impossible : ${tr(m[1])}`],
    [/^▶ (.*)$/s, m => `▶ ${text(m[1])}`],
    [/^معاينة: (.*)$/s, m => `Aperçu : ${text(m[1])}`],
    [/^الشرط (.*) : (نعم|لا)$/s, m => `Condition ${m[1]} : ${tr(m[2])}`],
    [/^دورة POUR رقم (\d+)$/, m => `POUR : itération ${m[1]}`],
    [/^(\d+) عناصر · (\d+) روابط$/, m => `${m[1]} formes · ${m[2]} flèches`],
    [/^مخرج (.+?) مرتبط بالفعل\. احذف رابطه أولاً.*$/, m => `La sortie ${tr(m[1])} est déjà reliée. Supprimez d'abord sa flèche.`],
    [/^تم اختيار مخرج (.+?)\. (?:اضغط على|اختر) الشكل المراد ربطه به\.$/, m => `Sortie ${tr(m[1])} choisie. Cliquez sur la forme à relier.`],
    [/^اربط المخرج «(.+)» أولاً$/, m => `Reliez d'abord la sortie « ${tr(m[1])} »`],
    [/^تم إدراج (.+) في المسار$/, m => `${tr(m[1])} : forme insérée`],
    [/^تم تصدير المشروع باسم: (.*)$/, m => `Projet exporté : ${m[1]}`],
    [/^اسم المتغير غير صالح: (.*)$/, m => `Nom de variable invalide : ${m[1]}`],
    [/^«(.+)» لم تُعط له قيمة بعد$/, m => `« ${m[1]} » n'a pas encore de valeur`],
    [/^رمز غير معروف: (.*)$/, m => `Symbole inconnu : ${m[1]}`],
    [/^ينتظر «(.+)» قبل «(.+)»$/, m => `« ${m[1]} » attendu avant « ${m[2] === "نهاية النص" ? "la fin" : m[2]} »`],
    [/^تعبير غير صحيح عند «(.+)»$/, m => `Expression incorrecte près de « ${m[1] === "نهاية النص" ? "la fin" : m[1]} »`],
    [/^«(.+)» في غير موضعه$/, m => `« ${m[1]} » mal placé`],
    [/^«(.+)» تربط بين شرطين منطقيين فقط$/, m => `« ${m[1]} » relie deux conditions`],
    [/^لا يمكن مقارنة (.+) مع (.+)$/, m => `Comparaison impossible entre ${m[1]} et ${m[2]}`],
    [/^العملية «(.+)» تحتاج إلى أعداد$/, m => `L'opération « ${m[1]} » exige des nombres`],
    [/^«(.+)» تعمل مع Entier فقط$/, m => `« ${m[1]} » ne s'applique qu'aux entiers`],
    [/^الدالة «(.+)» تحتاج إلى عدد$/, m => `La fonction « ${m[1]} » exige un nombre`]
];

// ترجمة نص من البرنامج
function tr(value) {
    if (lang !== "fr") return value;
    const s = String(value);
    const key = s.trim().replace(/\s+/g, " ");
    if (!/[\u0600-\u06FF]/.test(key)) return s;
    if (FR[key] !== undefined) return s.replace(s.trim(), () => FR[key]);
    for (const [pattern, make] of RULES) {
        const m = key.match(pattern);
        if (m) return make(m);
    }
    return s;
}

// ترجمة محتوى شكل: النصوص الافتراضية وكلمتا إقرأ / أكتب فقط
function text(value) {
    if (lang !== "fr") return value;
    const s = String(value);
    if (["بداية", "نهاية", "عملية", "هل الشرط محقق؟", "بداية / نهاية", "إدخال / إخراج", "إقرأ", "أكتب"].includes(s.trim()))
        return FR[s.trim()];
    return s.replace(/^(إقرأ|أكتب)(\s)/, (m, w, gap) => `${FR[w]}${gap}`);
}

window.I18N = { lang, tr, text };
document.documentElement.lang = lang;
document.documentElement.dir = lang === "fr" ? "ltr" : "rtl";

if (lang === "fr") {
    const ask = window.confirm.bind(window), tell = window.alert.bind(window), type = window.prompt.bind(window);
    window.confirm = message => ask(tr(message));
    window.alert = message => tell(tr(message));
    window.prompt = (message, value) => type(tr(message), value);

    // لا نترجم ما يكتبه المستخدم: الأشكال ونتائج الإخراج
    const skip = "#langBtn, .node, textarea, script, style, .output-line.result";
    const attributes = ["title", "placeholder", "aria-label"];
    const translate = node => {
        if (node.nodeType === Node.TEXT_NODE) {
            if (node.parentElement?.closest(skip)) return;
            const next = tr(node.nodeValue);
            if (next !== node.nodeValue) node.nodeValue = next;
            return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        attributes.forEach(a => {
            const old = node.getAttribute(a);
            if (old && tr(old) !== old) node.setAttribute(a, tr(old));
        });
        if (!node.matches(skip)) node.childNodes.forEach(translate);
    };
    translate(document.documentElement);
    new MutationObserver(changes => changes.forEach(c => {
        if (c.type === "childList") c.addedNodes.forEach(translate);
        else if (c.type === "characterData") translate(c.target);
        else translate(c.target);
    })).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributeFilter: attributes });

    const name = document.getElementById("projectName");
    name.value = tr(name.value);
}
})();
