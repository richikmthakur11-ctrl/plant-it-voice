"""Read-only command interpretation. Providers receive data, never a database handle."""
import re
import unicodedata
from decimal import Decimal
from typing import Literal, Protocol

from pydantic import BaseModel, ConfigDict, Field

Intent = Literal["RECORD_SALE", "ADD_STOCK", "CHECK_STOCK", "DAILY_REVENUE"]


class Command(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    text: str = Field(min_length=1, max_length=400)
    language: Literal["en", "bn"] = "en"


class Preview(BaseModel):
    productId: str
    quantity: int = Field(ge=1, le=9999)
    stockAfter: int = Field(ge=0)
    unitPricePaise: int | None = Field(default=None, gt=0)
    totalPaise: int | None = Field(default=None, gt=0)


class Interpretation(BaseModel):
    intent: Intent | None = None
    productId: str | None = None
    quantity: int | None = None
    unitPricePaise: int | None = None
    preview: Preview | None = None
    missingInformation: list[str] = Field(default_factory=list)
    requiresClarification: bool = False
    requiresConfirmation: bool = False
    message: str
    availableStock: int | None = None
    revenuePaise: int | None = None
    day: str | None = None


class CommandProvider(Protocol):
    def interpret(self, command: Command, catalog: list[dict], report: dict) -> Interpretation: ...


EN_NUMBERS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty"
BN_NUMBERS = "শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ বিশ"


def normalize(text):
    text = unicodedata.normalize("NFKC", text).casefold().replace("’", "'")
    text = text.translate(str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789", "\u200b\u200c\u200d"))
    return " ".join(text.split())


NUMBERS = {normalize(word): str(i) for names in (EN_NUMBERS, BN_NUMBERS)
           for i, word in enumerate(names.split())}
NUMBERS.update({"দু": "2", "একশ": "100", "দুশো": "200"})
SALE = r"sell|sold|বিক্রি(?: করলাম| করেছি| করুন| করো)?"
ADD = r"add(?: stock)?|restock|যোগ(?: করলাম| করেছি| করুন| করো)?"
REVENUE = r"(?:what is |what's |show )?(?:today's|today|daily) (?:total )?(?:sales revenue|revenue|sales)|(?:revenue|sales) today|আজকের (?:মোট )?(?:আয়|বিক্রি|revenue)(?: কত)?|আজ কত টাকার বিক্রি হয়েছে"
STOCK = r"(?:check stock(?: of| for)?|stock(?: of| for)?|how many) @p(?: are left| are available| are in stock| in stock| do i have| left)?|@p (?:stock|স্টক|কত আছে|কয়টি আছে|কতটি আছে)(?: কত| আছে)?|(?:কতটি|কত) @p আছে"
AMOUNT = r"(?P<amount>[0-9]{1,9}(?:\.[0-9]{1,2})?)"
PRICE = re.compile(r"(?:^| )(?P<prefix>for|at|each|total|প্রতি|মোট)?\s*(?P<currency>₹|rs\.?|inr)?\s*"
                   + AMOUNT + r"\s*(?P<unit>rupees?|টাকা|টাকায়)?(?: (?P<basis>each|per unit|total|প্রতি|করে|মোট))?$")


def aliases(product):
    en = normalize(product["en"])
    plural = en[:-1] + "ies" if en.endswith("y") else en + "s"
    return {en, plural, normalize(product["bn"]), normalize(product["id"])}


def replace_products(text, catalog):
    """Replace complete catalog names first; collisions and repetitions stay ambiguous."""
    found = []
    lookup = {}
    for p in catalog:
        for alias in aliases(p):
            lookup.setdefault(alias, []).append(p)
    if not lookup:
        return text, found
    pattern = "|".join(re.escape(k) for k in sorted(lookup, key=len, reverse=True))

    def replace(match):
        found.extend(lookup[match[1]])
        return "@p"

    return re.sub(r"(?<!\S)(" + pattern + r")(?:টির|ের|র)?(?=\s|$)", replace, text), found


class DeterministicProvider:
    def interpret(self, command, catalog, report):
        bn = command.language == "bn"
        text = normalize(command.text).rstrip("?!।.").strip()
        text = re.sub(r"^(?:please |i (?=sold )|we (?=sold )|আমি |আমরা )", "", text)
        # Internal placeholders must only come from catalog matching.
        if "@p" in text:
            return self.unsupported(bn)
        text = re.sub(r"(?<=[0-9])(?:টি|টা)(?=\s|$)", "", text)
        tokens = []
        for token in text.split():
            bare = re.sub(r"(টি|টা)$", "", token)
            tokens.append(NUMBERS.get(bare, token))
        text = " ".join(tokens)
        if re.fullmatch(normalize(REVENUE), text):
            revenue = report["revenuePaise"]
            return Interpretation(intent="DAILY_REVENUE", revenuePaise=revenue, day=report["day"],
                                  message=("আজকের আয়" if bn else "Today's revenue") + f": ₹{revenue/100:.2f}")

        body, found = replace_products(text, catalog)
        if re.search(r"(?:^| )(?:and|then|or|এবং|আর|তারপর|অথবা)(?: |$)|[;+]", text):
            return self.unsupported(bn, multiple=True)
        verbs = list(re.finditer(r"(?<!\S)(?:" + SALE + "|" + ADD + r")(?!\S)", body))
        if len(verbs) > 1 or len(found) > 1:
            return self.unsupported(bn, multiple=True)

        is_query = re.fullmatch(normalize(STOCK), body)
        if is_query:
            intent = "CHECK_STOCK"
        elif verbs:
            verb = verbs[0].group()
            intent = "RECORD_SALE" if re.fullmatch(SALE, verb) else "ADD_STOCK"
            body = (body[:verbs[0].start()]+" "+body[verbs[0].end():]).strip()
        elif re.match(r"(stock|check stock|how many) ", body) or body.endswith(" কত আছে"):
            intent = "CHECK_STOCK"
        else:
            return self.unsupported(bn)

        item = found[0] if found else None
        fields = {"intent": intent, "productId": item["id"] if item else None}

        def ask(field, en, bengali):
            return Interpretation(**fields, requiresClarification=True, missingInformation=[field],
                                  message=bengali if bn else en)

        if not item:
            words = set(body.split())
            candidates = [p for p in catalog if any(words.intersection(alias.split()) for alias in aliases(p))]
            if len(candidates) > 1:
                choices = ", ".join(p["bn" if bn else "en"] for p in candidates)
                return ask("productId", f"Which plant do you mean? {choices}", f"কোন গাছ বোঝাচ্ছেন? {choices}")
            return ask("productId", "Which plant? Use its full inventory name or code.",
                       "কোন গাছ? তালিকার পুরো নাম বা কোড লিখুন।")
        name = item["bn" if bn else "en"]
        if intent == "CHECK_STOCK":
            if not is_query:
                return self.unsupported(bn)
            stock = item["stock"]
            return Interpretation(**fields, availableStock=stock,
                                  message=f"{name}: {stock}টি মজুত।" if bn else f"{name}: {stock} in stock.")

        body = " ".join(body.split())
        if intent == "ADD_STOCK":
            body = re.sub(r" (?:to (?:the )?inventory|to stock|স্টকে)$", "", body)
        if sale_marker := re.search(r" (?:for|at|প্রতি|মোট)$", body):
            if re.fullmatch(r"[0-9]+ @p|@p [0-9]+", body[:sale_marker.start()]):
                return ask("price", "Please include the amount and whether it is each or total.",
                           "দাম লিখুন এবং তা প্রতিটির না মোট জানান।")
        money = PRICE.search(body)
        if money and any(money[g] for g in ("prefix", "currency", "unit", "basis")):
            body = body[:money.start()].strip()
        else:
            money = None
        if body == "@p":
            return ask("quantity", "How many plants? Add the quantity to your command.",
                       "কতটি গাছ? কমান্ডে সংখ্যা লিখুন।")
        qty_match = re.fullmatch(r"([0-9]{1,4}) @p|@p ([0-9]{1,4})", body)
        if not qty_match:
            return ask("command", "Use one quantity and one full plant name. Review every detail.",
                       "একটি পরিমাণ ও একটি গাছের পুরো নাম লিখুন।")
        qty = int(qty_match[1] or qty_match[2])
        if not qty:
            return ask("quantity", "Enter a whole quantity from 1 to 9999.", "১ থেকে ৯৯৯৯ পর্যন্ত পূর্ণ সংখ্যা লিখুন।")
        fields["quantity"] = qty
        sale = intent == "RECORD_SALE"
        price = item["pricePaise"] if sale else None
        if money:
            if not sale:
                return ask("purchaseCost", "Restock tracks units only. Remove the cost to review a quantity-only restock.",
                           "স্টকে শুধু পরিমাণ যোগ হয়। খরচ বাদ দিয়ে আবার যাচাই করুন।")
            markers = {money["prefix"], money["basis"]}
            each = bool(markers & {"each", "per unit", "প্রতি", "করে"})
            total = bool(markers & {"total", "মোট"})
            if each == total:
                return ask("priceBasis", f"Does {money['amount']} rupees mean the total or the unit price? Add ‘total’ or ‘each’.",
                           f"{money['amount']} টাকা মোট দাম নাকি প্রতিটির দাম? ‘মোট’ বা ‘প্রতি’ লিখুন।")
            amount = int(Decimal(money["amount"]) * 100)
            if amount != (qty*price if total else price):
                return ask("price", f"The catalog price is ₹{price/100:.2f} each. Check the amount before recording.",
                           f"তালিকায় প্রতিটির দাম ₹{price/100:.2f}। দাম যাচাই করুন।")
        elif sale and (verb == "sold" or verb.endswith(("করলাম", "করেছি"))):
            return ask("price", "What was the sale price? Include rupees and ‘each’ or ‘total’.",
                       "বিক্রির দাম কত ছিল? টাকার সঙ্গে ‘প্রতি’ বা ‘মোট’ লিখুন।")
        if sale and qty > item["stock"]:
            return ask("quantity", f"Only {item['stock']} available. Correct the quantity.",
                       f"মাত্র {item['stock']}টি আছে। পরিমাণ সংশোধন করুন।")
        preview = Preview(productId=item["id"], quantity=qty, unitPricePaise=price,
                          totalPaise=qty*price if sale else None,
                          stockAfter=item["stock"] + (-qty if sale else qty))
        return Interpretation(**fields, unitPricePaise=price, preview=preview, requiresConfirmation=True,
                              message="নিশ্চিত করার আগে লেনদেন যাচাই করুন।" if bn else "Review the transaction before confirming.")

    @staticmethod
    def unsupported(bn, multiple=False):
        if multiple:
            message = "একবারে একটি গাছ ও একটি কাজ লিখুন।" if bn else "Use one action and one unambiguous plant at a time."
        else:
            message = ("বিক্রি, স্টক যোগ, মজুত বা আজকের আয় জানতে একটি কমান্ড লিখুন।" if bn else
                       "Try one sale, restock, stock check or today's revenue command.")
        return Interpretation(missingInformation=["command"], requiresClarification=True, message=message)


provider: CommandProvider = DeterministicProvider()
