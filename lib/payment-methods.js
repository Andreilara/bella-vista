export const MOCK_METHODS=[
 {id:'maya',name:'Maya',logos:['maya']},
 {id:'gcash',name:'GCash',logos:['gcash']},
 {id:'card',name:'Credit/Debit Card',logos:['visa','mastercard']}
];
export const LEDGER_METHODS=['Cash',...MOCK_METHODS.map(method=>method.name),'Bank transfer','Other'];
