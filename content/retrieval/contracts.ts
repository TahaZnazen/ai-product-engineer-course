/** 30 invented supplier contracts for lesson 6, and 60 questions with the passages that answer them. If you change a word here, the numbers in the lesson change: tests/retrieval.test.ts checks them. */
export type Topic = "parties" | "delivery" | "prices" | "payment" | "discount" | "late" | "returns" | "liability" | "end" | "special";
export type Section = { contract: string; supplier: string; topic: Topic; title: string; text: string };
export type Contract = { id: string; supplier: string; goods: string; sections: Section[] };

type Row = [id: string, supplier: string, goods: string, currency: string, pay: number, discount: string, within: number, late: string, cap: string, back: number, notice: number, style: 0 | 1 | 2, special: string];
/** The first two are the trap: the same supplier, nearly the same number, other values. */
const rows: Row[] = [
  ["CT-2291", "Northgate Fixtures Ltd", "shop shelving", "GBP", 45, "3%", 10, "1%", "8%", 14, 90, 0, "Deliveries to sites in Scotland and Northern Ireland may take five additional working days. During these five days, clause 6 does not apply."],
  ["CT-2219", "Northgate Fixtures Ltd", "display lighting", "GBP", 30, "2%", 7, "0.5%", "5%", 30, 60, 0, "Lamps that fail within 24 months are replaced on site by the Supplier, including the work of the electrician."],
  ["CT-1874", "Harlow Paper Co", "packaging and cartons", "GBP", 60, "2.5%", 14, "0.75%", "10%", 21, 30, 1, "Unopened pallets can be handed back at the end of the season, and the Supplier pays for the transport."],
  ["CT-3055", "Meridian Textiles Inc", "work clothing", "USD", 30, "1.5%", 10, "1%", "6%", 30, 60, 2, "Garments with a printed company name cannot be returned, unless the print itself is faulty."],
  ["CT-1420", "Kestrel Logistics LLC", "road transport", "USD", 15, "1%", 5, "2%", "12%", 7, 30, 1, "The fuel surcharge follows the weekly index of the Department of Energy and is shown as a separate line on every invoice."],
  ["CT-2768", "Brightwater Chemicals GmbH", "cleaning agents", "EUR", 30, "2%", 8, "0.5%", "5%", 14, 90, 2, "Empty canisters are collected free of charge, provided that at least twenty of them are ready."],
  ["CT-3312", "Osprey Digital Ltd", "till software", "GBP", 30, "5%", 30, "4%", "20%", 30, 90, 1, "If the service is down for more than four hours in a month, the fee for that month is reduced by a quarter."],
  ["CT-1093", "Fenwick Foods plc", "canteen supplies", "GBP", 21, "1%", 7, "3%", "15%", 2, 30, 0, "Chilled goods that arrive above five degrees are refused at the door and count as not delivered."],
  ["CT-2640", "Al Noor Trading LLC", "office furniture", "AED", 60, "2%", 15, "0.5%", "10%", 14, 60, 2, "During the month of Ramadan, delivery times are extended by three days without any deduction."],
  ["CT-2087", "Tidewater Office Supply Inc", "printers and toner", "USD", 45, "2%", 10, "1%", "7%", 30, 30, 1, "Used cartridges can be sent in with a prepaid label. For every hundred, the Supplier issues a credit note of 50 dollars."],
  ["CT-3127", "Castellan Security Ltd", "alarm systems", "GBP", 30, "2%", 14, "1.5%", "9%", 14, 90, 0, "A technician must be on site within two hours after an alarm fault is reported, also at night and on public holidays."],
  ["CT-1655", "Lindqvist Kitchens AB", "break room equipment", "EUR", 30, "3%", 10, "1%", "8%", 30, 60, 1, "Strikes at a sea port release the Supplier from its deadlines for as long as the strike lasts."],
  ["CT-2433", "Palmer Uniforms Inc", "safety shoes", "USD", 30, "2%", 20, "1%", "5%", 60, 30, 2, "Shoes that have been worn for less than a week can be swapped for another size at no cost."],
  ["CT-2954", "Rowan Print Works Ltd", "brochures and labels", "GBP", 30, "2%", 7, "2%", "10%", 7, 30, 1, "Printed quantities may differ from the order by up to five percent, and the invoice shows the real quantity."],
  ["CT-1338", "Danube Glass Kft", "glass doors", "EUR", 45, "2%", 12, "0.75%", "6%", 10, 90, 0, "Breakage must be photographed and reported within 48 hours after unloading. Later claims are not accepted."],
  ["CT-3401", "Summit Cloud Services Inc", "data backup", "USD", 30, "8%", 30, "5%", "25%", 30, 90, 2, "All customer records stay in data centres inside the United States and are erased 30 days after the agreement ends."],
  ["CT-2176", "Hollis Plumbing Supplies Ltd", "sanitary equipment", "GBP", 60, "1.5%", 10, "0.5%", "5%", 28, 30, 1, "Products made to measure are paid half in advance, and the early payment discount does not apply to them."],
  ["CT-1799", "Marlow Garden Centres Ltd", "plants and planters", "GBP", 14, "1%", 3, "2%", "10%", 3, 30, 2, "Plants that die within six weeks are replaced once, if they were watered according to the instructions."],
  ["CT-2865", "Cobalt Batteries GmbH", "forklift batteries", "EUR", 30, "2.5%", 10, "1%", "8%", 14, 60, 0, "The Supplier takes back old batteries and pays the current scrap value of the lead."],
  ["CT-3239", "Prairie Wind Energy LLC", "electricity", "USD", 21, "0.5%", 7, "1%", "4%", 5, 180, 1, "If consumption falls by more than thirty percent compared with the previous year, a fee for unused capacity is due."],
  ["CT-1562", "Whitmore Catering Ltd", "event catering", "GBP", 14, "2%", 5, "5%", "30%", 1, 14, 2, "The number of guests can be lowered free of charge up to seven days before the event."],
  ["CT-2510", "Sable Coffee Roasters Inc", "coffee and machines", "USD", 30, "2%", 10, "1%", "5%", 14, 30, 0, "The machines are on loan and stay the property of the Supplier as long as at least 40 kilograms of coffee are ordered per month."],
  ["CT-3078", "Gulf Marine Freight FZE", "sea freight", "AED", 45, "1%", 10, "0.5%", "5%", 10, 60, 1, "Containers that are returned after more than ten days cost 80 dollars for each additional day."],
  ["CT-1911", "Ashdown Flooring Ltd", "carpets and tiles", "GBP", 45, "3%", 14, "1%", "10%", 21, 60, 2, "Tiles of one order come from one production batch. If the colours do not match, the Supplier replaces the whole floor."],
  ["CT-2702", "Verity Cleaning Services Ltd", "office cleaning", "GBP", 30, "1%", 10, "2%", "15%", 5, 60, 0, "Staff are paid at least the real living wage, and the Customer can ask for proof once a year."],
  ["CT-3366", "Orchard Medical Inc", "first aid kits", "USD", 30, "2%", 15, "1%", "5%", 30, 30, 1, "Items must have at least 18 months left before their expiry date when they arrive."],
  ["CT-1247", "Bergmann Tools GmbH", "power tools", "EUR", 30, "3%", 14, "0.5%", "5%", 30, 90, 2, "Every tool is calibrated once a year at no cost. During this time the Supplier lends a replacement."],
  ["CT-2588", "Lakeshore Signs Inc", "shop signs", "USD", 45, "2%", 10, "1.5%", "9%", 14, 30, 0, "Building permits are obtained by the Customer. If a permit is missing, the deadline moves accordingly and no penalty is due."],
  ["CT-3190", "Halden Water Coolers Ltd", "water coolers", "GBP", 30, "2%", 10, "1%", "6%", 14, 30, 1, "The filters are changed every six months, and the visit is announced three days ahead."],
  ["CT-2023", "Quayside Recycling Ltd", "waste collection", "GBP", 21, "1%", 7, "3%", "20%", 2, 90, 2, "If a container is contaminated with food, the whole load is charged as general waste."],
];

/** Three ways to say the same, as in real contracts from three law firms. No section repeats the number or the name. */
const say: Record<Exclude<Topic, "special">, [string, (r: { goods: string; currency: string; pay: number; discount: string; within: number; late: string; cap: string; back: number; notice: number }) => string][]> = {
  parties: [["Subject and term", (r) => `The Supplier sells ${r.goods} to the Customer. The agreement starts on the day of the last signature and runs for an indefinite period. General terms printed on order forms or invoices do not apply.`],
    ["Scope", (r) => `This agreement covers all orders for ${r.goods}. It replaces earlier agreements on the same subject. Changes are valid only in writing and when signed by both sides.`],
    ["Object of the agreement", (r) => `The parties agree on the supply of ${r.goods} as described in the current catalogue. Annexes are part of the agreement. In case of doubt, the main text comes before the annexes.`]],
  delivery: [["Delivery", () => `The Supplier delivers to the address on the order during normal business hours. The delivery date in the order confirmation is binding. Partial deliveries are possible if the Customer agrees.`],
    ["Shipment and risk", () => `Goods travel at the risk of the vendor until they have been unloaded. A consignment note with the order reference accompanies each shipment. The agreed date of arrival is fixed.`],
    ["Place and time of performance", () => `Performance takes place at the premises of the Customer. The dates in the schedule are firm. The Customer signs for receipt, which does not confirm that the goods are free of faults.`]],
  prices: [["Prices", (r) => `Prices are in ${r.currency} and fixed for twelve months. After that, the Supplier can propose new prices with three months' notice. Packaging and transport are included.`],
    ["Charges", (r) => `All charges are stated in ${r.currency} without sales tax. An adjustment is possible once per calendar year and is limited to the official rate of inflation. Freight is included.`],
    ["Remuneration", (r) => `The remuneration follows the price list in ${r.currency}. Increases need the consent of the Customer. There are no additional costs for handling, insurance or paperwork.`]],
  payment: [["Payment terms", (r) => `Invoices are due ${r.pay} days after receipt of a correct invoice. The invoice shows the order number. In case of a dispute, the Customer pays the part that is not disputed.`],
    ["Invoicing and settlement", (r) => `Settlement is made by bank transfer no later than ${r.pay} days after the invoice date. An invoice without an order reference can be sent back. Interest on overdue amounts is four percent a year.`],
    ["When invoices fall due", (r) => `The Customer transfers the amount of the invoice within ${r.pay} days. The period begins when both the goods and the invoice have arrived. The Customer can set off its own claims.`]],
  discount: [["Early payment discount", (r) => `If the Customer pays within ${r.within} days after receipt of the invoice, it can deduct ${r.discount} from the invoice total. The date on which the bank account of the Customer is debited counts.`],
    ["Cash discount", (r) => `A deduction of ${r.discount} is granted when settlement takes place no more than ${r.within} days after the invoice date. It is calculated on the net amount and not on freight or tax.`],
    ["Reduction for prompt transfer", (r) => `For transfers that arrive within ${r.within} days, the amount due is lowered by ${r.discount}. The reduction is not available while older invoices are open.`]],
  late: [["Late delivery", (r) => `If the Supplier delivers late, the Customer can deduct ${r.late} of the order value for each started week of delay, up to ${r.cap} in total. The Customer has to announce the deduction before it pays the invoice.`],
    ["Liquidated damages", (r) => `For every week by which the agreed date of arrival is missed, liquidated damages of ${r.late} of the value of the shipment are payable, limited to ${r.cap}. Further claims remain possible if the actual loss is proven to be higher.`],
    ["Consequences of delay", (r) => `When a firm date is not met, the remuneration for the affected items falls by ${r.late} per week, but by no more than ${r.cap}. After four weeks, the Customer can cancel the affected items.`]],
  returns: [["Returns and defects", (r) => `The Customer reports visible defects within ${r.back} days. The Supplier repairs or replaces defective goods. If this fails twice, the Customer can return them and gets the full price back.`],
    ["Warranty and complaints", (r) => `Complaints about visible faults are made within ${r.back} days after unloading. The vendor chooses between repair and replacement. The warranty for hidden faults is two years.`],
    ["Faulty items", (r) => `Items with faults are listed in a message to the Supplier no later than ${r.back} days after receipt. The Supplier collects them. Until they are replaced, the Customer keeps back their value.`]],
  liability: [["Liability", (r) => `Each party is liable for damage that it causes through negligence. For slight negligence, liability is limited to twice the yearly order value in ${r.currency}. This limit does not apply to injuries.`],
    ["Limitation of liability", () => `Neither side answers for loss of profit or indirect loss. The total amount per year cannot exceed the charges paid in the previous twelve months. Fraud and personal injury are excluded from this limit.`],
    ["Responsibility for damage", () => `The Supplier keeps an insurance policy that covers damage to property and persons, and shows proof on request. Damage that neither side could foresee is carried by the side that suffers it.`]],
  end: [["Termination", (r) => `Either party can end the agreement with ${r.notice} days' notice to the end of a month. Orders that were confirmed before that date are still delivered and paid.`],
    ["Duration and cancellation", (r) => `The agreement can be cancelled in writing, with a period of ${r.notice} days. If one side breaks an important duty and does not repair this within two weeks, the other side can cancel at once.`],
    ["Ending the cooperation", (r) => `Each side can leave the agreement ${r.notice} days after a written message to the other side. Documents and samples are given back. Confidentiality continues for three years.`]],
};
const order = ["parties", "delivery", "prices", "payment", "discount", "late", "returns", "liability", "end"] as const;

export const contracts: Contract[] = rows.map(([id, supplier, goods, currency, pay, discount, within, late, cap, back, notice, style, special]) => {
  const values = { goods, currency, pay, discount, within, late, cap, back, notice };
  const sections: Section[] = order.map((topic, i) => { const [title, text] = say[topic][style]!; return { contract: id, supplier, topic, title: `${i + 1}. ${title}`, text: text(values) }; });
  return { id, supplier, goods, sections: [...sections, { contract: id, supplier, topic: "special", title: "10. Special conditions", text: special }] };
});
export const sections = contracts.flatMap((c) => c.sections);
/** One contract as a person would read it. */
export const asText = (c: Contract) => `Contract ${c.id}\nSupplier: ${c.supplier}\n\n${c.sections.map((s) => `${s.title}\n${s.text}`).join("\n\n")}`;

export type Kind = "number" | "supplier" | "meaning" | "exception" | "none";
export const kinds: Record<Kind, string> = { number: "Contract number", supplier: "Supplier and topic", meaning: "Other words, no name", exception: "Rule and exception", none: "Not in the contracts" };
/** `need`: all passages that a correct answer needs, as contract and topic. */
export type Question = { q: string; kind: Kind; need: [string, Topic][] };
const n = (q: string, ...need: [string, Topic][]): Question => ({ q, kind: "number", need });
const s = (q: string, ...need: [string, Topic][]): Question => ({ q, kind: "supplier", need });
const m = (q: string, id: string): Question => ({ q, kind: "meaning", need: [[id, "special"]] });
const e = (q: string, id: string, rule: Topic): Question => ({ q, kind: "exception", need: [[id, rule], [id, "special"]] });
const no = (q: string): Question => ({ q, kind: "none", need: [] });
export const questions: Question[] = [
  n("What is the early payment discount in CT-2291?", ["CT-2291", "discount"]), n("How much can we deduct for late delivery under CT-2219?", ["CT-2219", "late"]),
  n("CT-1874: when is an invoice due?", ["CT-1874", "payment"]), n("What does CT-3055 say about returns?", ["CT-3055", "returns"]),
  n("What is the notice period of CT-3312?", ["CT-3312", "end"]), n("Which discount applies to CT-2768?", ["CT-2768", "discount"]),
  n("What is the penalty for delay in CT-1093?", ["CT-1093", "late"]), n("Payment terms of CT-2640?", ["CT-2640", "payment"]),
  n("Is there a limit of liability in CT-2087?", ["CT-2087", "liability"]), n("How can we terminate CT-3239?", ["CT-3239", "end"]),
  n("Can prices be raised under CT-2433?", ["CT-2433", "prices"]), n("How long do we have to report defects under CT-1338?", ["CT-1338", "returns"]),

  s("Northgate delivered the lighting two weeks late. How much can we keep back?", ["CT-2219", "late"]), s("What do we save if we pay Harlow Paper quickly?", ["CT-1874", "discount"]),
  s("How many days do we have to pay Meridian Textiles?", ["CT-3055", "payment"]), s("Kestrel Logistics missed the date. What are we owed?", ["CT-1420", "late"]),
  s("How do we get out of the agreement with Osprey Digital?", ["CT-3312", "end"]), s("Can Fenwick Foods make its products more expensive?", ["CT-1093", "prices"]),
  s("We found broken items from Bergmann Tools. By when must we complain?", ["CT-1247", "returns"]), s("Who pays if Brightwater Chemicals causes damage in our building?", ["CT-2768", "liability"]),
  s("What do we get for paying Ashdown Flooring early?", ["CT-1911", "discount"]), s("When does money have to reach Prairie Wind Energy?", ["CT-3239", "payment"]),
  s("Rowan Print Works was a week late with the brochures. What can we subtract?", ["CT-2954", "late"]), s("How long in advance must we tell Summit Cloud that we are leaving?", ["CT-3401", "end"]),

  m("Which supplier takes back goods we did not use after Christmas, and covers the shipping?", "CT-1874"), m("Who gives us money for old toner?", "CT-2087"),
  m("Which company must send somebody quickly when the burglar system is broken?", "CT-3127"), m("Which food can we reject because it is too warm?", "CT-1093"),
  m("Who has to keep our information inside America?", "CT-3401"), m("What happens if fewer people come to the party than planned?", "CT-1562"),
  m("Which provider owes us something after an outage?", "CT-3312"), m("Who changes footwear that does not fit?", "CT-2433"),
  m("Where do we get a loan device while ours is being checked?", "CT-1247"), m("Which supplier exchanges dead flowers?", "CT-1799"),
  m("Who guarantees fair salaries for its workers?", "CT-2702"), m("What if the shades of the floor are different?", "CT-1911"),

  e("Northgate brought the shelving to our shop in Glasgow three days late. Can we deduct something?", "CT-2291", "late"), e("Al Noor Trading was two days late during Ramadan. What can we deduct?", "CT-2640", "late"),
  e("Lindqvist Kitchens is late because of a strike in the harbour. Do we get a reduction?", "CT-1655", "late"), e("Can we take the early payment discount for the bathtub that Hollis Plumbing made to measure?", "CT-2176", "discount"),
  e("Lakeshore Signs is late, but we had no building permit yet. Is a penalty due?", "CT-2588", "late"), e("Can we send back jackets from Meridian Textiles with our logo on them?", "CT-3055", "returns"),
  e("Two glass doors from Danube Glass arrived broken five days ago. Can we still complain?", "CT-1338", "returns"), e("Osprey Digital was down for six hours in May. What do we pay for that month?", "CT-3312", "prices"),
  e("Fenwick Foods brought the milk on time, but at nine degrees. Can we deduct for late delivery?", "CT-1093", "late"), e("Rowan Print Works delivered 4% more labels than ordered. Which price do we pay?", "CT-2954", "prices"),
  e("Can we cancel Sable Coffee and keep the machines?", "CT-2510", "end"), e("We want to end the contract with Summit Cloud. What happens with our backups?", "CT-3401", "end"),

  no("What does CT-2292 say about discounts?"), no("Which supplier offers a loyalty bonus for large yearly volumes?"), no("What are the terms with Pemberton Steel?"),
  no("How many carbon credits does Kestrel Logistics buy?"), no("Does any contract allow payment in bitcoin?"), no("Who is our contact person at Harlow Paper?"),
  no("Which contract has a non-compete clause for five years?"), no("What is the parking fee for delivery trucks?"), no("Does Verity Cleaning also wash windows on the outside?"),
  no("Which supplier went bankrupt last year?"), no("What was our total spending with Tidewater in March?"), no("Which contract was signed by the finance director?"),
];
