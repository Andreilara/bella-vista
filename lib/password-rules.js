export const MIN_PASSWORD_LENGTH=12;

export const passwordChecks=password=>[
 [`At least ${MIN_PASSWORD_LENGTH} characters`,password.length>=MIN_PASSWORD_LENGTH],
 ['A number (e.g. 0–9)',/\p{Nd}/u.test(password)],
 ['Lowercase letters',/\p{Ll}/u.test(password)],
 ['Uppercase letters',/\p{Lu}/u.test(password)],
 ['A symbol or special character (e.g. @#$!)',/[\p{P}\p{S}]/u.test(password)]
];

export const strongPassword=password=>typeof password==='string'&&password.length<=128&&passwordChecks(password).every(([,valid])=>valid);
export const PASSWORD_HINT=`Use ${MIN_PASSWORD_LENGTH} to 128 characters with a number, a lowercase letter, an uppercase letter, and a special character.`;
