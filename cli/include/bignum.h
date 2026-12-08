#ifndef BIGNUM_H_
#define BIGNUM_H_

#include <stdbool.h>

/*
 * Entiers signés en précision arbitraire, stockés sous forme de chaînes décimales.
 * Chaque fonction qui renvoie un char * alloue le résultat (à libérer avec free),
 * ou renvoie NULL si l'entrée est invalide, en cas de division par zéro ou
 * d'échec d'allocation.
 */

bool bignum_is_valid(const char *str);
char *bignum_normalize(const char *str);
char *bignum_add(const char *lhs, const char *rhs);
char *bignum_sub(const char *lhs, const char *rhs);
char *bignum_mul(const char *lhs, const char *rhs);
char *bignum_div(const char *lhs, const char *rhs);
char *bignum_mod(const char *lhs, const char *rhs);
char *bignum_pow(const char *lhs, const char *rhs);

/* Évalue une expression : + - * x / % ^, parenthèses, moins unaire, priorités usuelles. */
char *bignum_evaluate(const char *expr);

#endif
