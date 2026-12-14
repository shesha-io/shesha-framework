using Abp.Dependency;
using Abp.Domain.Entities;
using Abp.Timing;
using Newtonsoft.Json.Linq;
using Shesha.EntityReferences;
using Shesha.Extensions;
using Shesha.JsonLogic.Exceptions;
using Shesha.Permissions.Entity;
using Shesha.Reflection;
using Shesha.Specifications;
using Shesha.Utilities;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Diagnostics.CodeAnalysis;
using System.Linq;
using System.Globalization;
using System.Linq.Expressions;
using System.Reflection;

namespace Shesha.JsonLogic
{
    /// <summary>
    /// Json Logic to Linq converter
    /// </summary>
    public class JsonLogic2LinqConverter : IJsonLogic2LinqConverter, ITransientDependency
    {
        private readonly ISpecificationsFinder _specificationsFinder;
        private readonly ISpecificationManager _specificationsManager;
        private readonly IPermissionedEntityProvider _permissionedEntityProvider;

        public JsonLogic2LinqConverter(ISpecificationsFinder specificationsFinder, ISpecificationManager specificationsManager, IPermissionedEntityProvider permissionedEntityProvider)
        {
            _specificationsFinder = specificationsFinder;
            _specificationsManager = specificationsManager;
            _permissionedEntityProvider = permissionedEntityProvider;
        }

        private const string StringStr = "string";

        private readonly string BooleanStr = nameof(Boolean).ToLower();
        private readonly string Number = nameof(Number).ToLower();
        private readonly string In = nameof(In).ToLower();
        private readonly string And = nameof(And).ToLower();

        private readonly MethodInfo MethodContains = typeof(Enumerable).GetMethods(
                        BindingFlags.Static | BindingFlags.Public)
                        .Single(m => m.Name == nameof(Enumerable.Contains)
                            && m.GetParameters().Length == 2);

        private delegate Expression Binder(Expression left, Expression right);

        private Expression Reduce(Expression? acc, Expression right, Binder binder)
        {
            return acc == null
                ? right
                : binder(acc, right);
        }

        private Expression CombineExpressions<T>(JToken[] tokens, Binder binder, ParameterExpression param)
        {
            if (!tokens.Any())
                throw new ArgumentException($"tokens list must not be empty", nameof(tokens));

            Expression? acc = null;
            foreach (var argument in tokens)
            {
                var parsedArgument = ParseTree<T>(argument, param);
                acc = Reduce(acc, parsedArgument, binder);
            }

            return acc ?? throw new Exception("Failed to combine linq expressions");
        }

        private Expression CombineExpressions<T>(Expression[] expressions, Binder binder, ParameterExpression param)
        {
            if (!expressions.Any())
                throw new ArgumentException($"expressions list must not be empty", nameof(expressions));

            Expression? acc = null;
            foreach (var expression in expressions)
            {
                acc = Reduce(acc, expression, binder);
            }

            return acc ?? throw new Exception("Failed to combine linq expressions");
        }

        private Expression ParseTree<T>(JToken rule, ParameterExpression param)
        {
            return ParseTreeOrNull<T>(rule, param) ?? throw new JsonLogicParsingFailedException("Expression parsing returns null", rule);
        }

        private Expression? ParseTreeOrNull<T>(
            JToken rule,
            ParameterExpression param)
        {
            if (rule is JValue value)
                return Expression.Constant(value.Value);

            if (rule is JArray array)
                throw new NotImplementedException();

            if (rule is JObject ruleObj)
            {
                if (!ruleObj.HasValues)
                    return Expression.Empty();

                if (!TryGetOperator(rule, out var @operator))
                    throw new JsonLogicParsingFailedException("Failed to parse expression", rule);

                switch (@operator.Name)
                {
                    case JsOperators.And:
                        return CombineExpressions<T>(@operator.Arguments, Expression.AndAlso, param);

                    case JsOperators.Or:
                        return CombineExpressions<T>(@operator.Arguments, Expression.OrElse, param);

                    case JsOperators.Equal:
                    case JsOperators.StrictEqual:
                        {
                            return ParseEqualExpression<T>(param, @operator);
                        }

                    case JsOperators.NotEqual:
                    case JsOperators.StrictNotEqual:
                        {
                            var equalExpression = ParseEqualExpression<T>(param, @operator);
                            return Expression.Not(equalExpression);
                        }

                    case JsOperators.Greater:
                        {
                            return Compare<T>(param, @operator.Arguments, pair => pair,
                                pair =>
                                {
                                    Expression? expr = null;

                                    #region datetime
                                    // try to compare var and datetime const (normal order)
                                    if (TryCompareMemberAndDateTime(pair.Left, pair.Right,
                                        dt => dt.EndOfTheMinute(), // compare with end of the minute to exclude current value
                                        Expression.GreaterThan,
                                        out expr
                                    ))
                                        return expr;

                                    // try to compare datetime const and var (reverse order)
                                    if (TryCompareMemberAndDateTime(pair.Right, pair.Left,
                                        dt => dt.StartOfTheMinute(),
                                        Expression.LessThan,
                                        out expr
                                    ))
                                        return expr;
                                    #endregion

                                    #region date

                                    // try to compare var and datetime const (normal order)
                                    if (TryCompareMemberAndDate(pair.Left, pair.Right,
                                        dt => dt.EndOfTheDay(), // compare with end of the day to exclude current value
                                        Expression.GreaterThan,
                                        out expr
                                    ))
                                        return expr;

                                    // try to compare datetime const and var (reverse order)
                                    if (TryCompareMemberAndDate(pair.Right, pair.Left,
                                        dt => dt.StartOfTheDay(),
                                        Expression.LessThan,
                                        out expr
                                    ))
                                        return expr;

                                    #endregion

                                    #region time

                                    // try to compare var and time const (normal order)
                                    if (TryCompareMemberAndTime(pair.Left, pair.Right,
                                        t => t.EndOfTheMinute(), // compare with end of the minute
                                        Expression.GreaterThan,
                                        out expr
                                    ))
                                        return expr;

                                    // try to compare time const and var (reverse order)
                                    if (TryCompareMemberAndTime(pair.Right, pair.Left,
                                        t => t.StartOfTheMinute(),
                                        Expression.LessThan,
                                        out expr
                                    ))
                                        return expr;

                                    #endregion

                                    var convertedPair = PrepareExpressionPair(pair);
                                    return Expression.GreaterThan(convertedPair.Left, convertedPair.Right);
                                });
                        }

                    case JsOperators.GreaterOrEqual:
                        {
                            return Compare<T>(param, @operator.Arguments, pair => pair,
                                pair =>
                                {
                                    Expression? expr = null;

                                    #region datetime
                                    // try to compare var and datetime const (normal order)
                                    if (TryCompareMemberAndDateTime(pair.Left, pair.Right,
                                        dt => dt.StartOfTheMinute(), // compare with start of the minute to include current value
                                        Expression.GreaterThanOrEqual,
                                        out expr
                                    ))
                                        return expr;

                                    // try to compare datetime const and var (reverse order)
                                    if (TryCompareMemberAndDateTime(pair.Right, pair.Left,
                                        dt => dt.EndOfTheMinute(),
                                        Expression.LessThanOrEqual,
                                        out expr
                                    ))
                                        return expr;
                                    #endregion

                                    #region date

                                    // try to compare var and datetime const (normal order)
                                    if (TryCompareMemberAndDate(pair.Left, pair.Right,
                                        dt => dt.StartOfTheDay(), // compare with start of the day to include current value
                                        Expression.GreaterThanOrEqual,
                                        out expr
                                    ))
                                        return expr;

                                    // try to compare datetime const and var (reverse order)
                                    if (TryCompareMemberAndDate(pair.Right, pair.Left,
                                        dt => dt.EndOfTheDay(),
                                        Expression.LessThanOrEqual,
                                        out expr
                                    ))
                                        return expr;

                                    #endregion

                                    #region time

                                    // try to compare var and time const (normal order)
                                    if (TryCompareMemberAndTime(pair.Left, pair.Right,
                                        t => t.StartOfTheMinute(), // compare with start of the minute
                                        Expression.GreaterThanOrEqual,
                                        out expr
                                    ))
                                        return expr;

                                    // try to compare time const and var (reverse order)
                                    if (TryCompareMemberAndTime(pair.Right, pair.Left,
                                        t => t.EndOfTheMinute(),
                                        Expression.LessThanOrEqual,
                                        out expr
                                    ))
                                        return expr;

                                    #endregion

                                    var convertedPair = PrepareExpressionPair(pair);
                                    return Expression.GreaterThanOrEqual(convertedPair.Left, convertedPair.Right);
                                });
                        }

                    case JsOperators.Less:
                        {
                            return Compare<T>(param, @operator.Arguments, pair => pair,
                                pair =>
                                {
                                    Expression? expr = null;

                                    #region datetime
                                    // try to compare var and datetime const (normal order)
                                    if (TryCompareMemberAndDateTime(pair.Left, pair.Right,
                                        dt => dt.StartOfTheMinute(), // compare with start of the minute to exclude current value
                                        Expression.LessThan,
                                        out expr
                                    ))
                                        return expr;

                                    // try to compare datetime const and var (reverse order)
                                    if (TryCompareMemberAndDateTime(pair.Right, pair.Left,
                                        dt => dt.EndOfTheMinute(),
                                        Expression.GreaterThan,
                                        out expr
                                    ))
                                        return expr;
                                    #endregion

                                    #region date

                                    // try to compare var and datetime const (normal order)
                                    if (TryCompareMemberAndDate(pair.Left, pair.Right,
                                        dt => dt.StartOfTheDay(), // compare with start of the day to exclude current value
                                        Expression.LessThan,
                                        out expr
                                    ))
                                        return expr;

                                    // try to compare datetime const and var (reverse order)
                                    if (TryCompareMemberAndDate(pair.Right, pair.Left,
                                        dt => dt.EndOfTheDay(),
                                        Expression.GreaterThan,
                                        out expr
                                    ))
                                        return expr;

                                    #endregion

                                    #region time

                                    // try to compare var and time const (normal order)
                                    if (TryCompareMemberAndTime(pair.Left, pair.Right,
                                        t => t.StartOfTheMinute(), // compare with start of the minute to exclude current value
                                        Expression.LessThan,
                                        out expr
                                    ))
                                        return expr;

                                    // try to compare time const and var (reverse order)
                                    if (TryCompareMemberAndTime(pair.Right, pair.Left,
                                        t => t.EndOfTheMinute(),
                                        Expression.GreaterThan,
                                        out expr
                                    ))
                                        return expr;

                                    #endregion

                                    var convertedPair = PrepareExpressionPair(pair);
                                    return Expression.LessThan(convertedPair.Left, convertedPair.Right);
                                });
                        }

                    case JsOperators.LessOrEqual:
                        {
                            return Compare<T>(param, @operator.Arguments, pair => pair,
                                pair =>
                                {
                                    Expression? expr = null;

                                    #region datetime
                                    // try to compare var and datetime const (normal order)
                                    if (TryCompareMemberAndDateTime(pair.Left, pair.Right,
                                        dt => dt.EndOfTheMinute(), // compare with end of the minute to include current value
                                        Expression.LessThanOrEqual,
                                        out expr
                                    ))
                                        return expr;

                                    // try to compare datetime const and var (reverse order)
                                    if (TryCompareMemberAndDateTime(pair.Right, pair.Left,
                                        dt => dt.StartOfTheMinute(),
                                        Expression.GreaterThanOrEqual,
                                        out expr
                                    ))
                                        return expr;
                                    #endregion

                                    #region date

                                    // try to compare var and datetime const (normal order)
                                    if (TryCompareMemberAndDate(pair.Left, pair.Right,
                                        dt => dt.EndOfTheDay(), // compare with end of the day to include current value
                                        Expression.LessThanOrEqual,
                                        out expr
                                    ))
                                        return expr;

                                    // try to compare datetime const and var (reverse order)
                                    if (TryCompareMemberAndDate(pair.Right, pair.Left,
                                        dt => dt.StartOfTheDay(),
                                        Expression.GreaterThanOrEqual,
                                        out expr
                                    ))
                                        return expr;

                                    #endregion

                                    #region time

                                    // try to compare var and time const (normal order)
                                    if (TryCompareMemberAndTime(pair.Left, pair.Right,
                                        t => t.EndOfTheMinute(), // compare with end of the minute to include current value
                                        Expression.LessThanOrEqual,
                                        out expr
                                    ))
                                        return expr;

                                    // try to compare time const and var (reverse order)
                                    if (TryCompareMemberAndTime(pair.Right, pair.Left,
                                        t => t.StartOfTheMinute(),
                                        Expression.GreaterThanOrEqual,
                                        out expr
                                    ))
                                        return expr;

                                    #endregion

                                    var convertedPair = PrepareExpressionPair(pair);
                                    return Expression.LessThanOrEqual(convertedPair.Left, convertedPair.Right);
                                });
                        }

                    case JsOperators.Negotiation:
                    case JsOperators.Not:
                        {
                            if (@operator.Arguments.Count() != 1)
                                throw new Exception($"{JsOperators.Not} operator must contain exactly one argument");

                            var arg = ParseTree<T>(@operator.Arguments[0], param);

                            if (arg is MemberExpression memberExpr)
                            {
                                if (memberExpr.Type == typeof(bool))
                                    return Expression.Not(memberExpr);
                                if (IsNonNullableValueType(memberExpr))
                                    return Expression.Constant(false);
                                return Expression.Equal(memberExpr, Expression.Constant(null));
                            }

                            return Expression.Not(arg);
                        }
                    case JsOperators.DoubleNegotiation:
                        {
                            if (@operator.Arguments.Count() != 1)
                                throw new Exception($"{JsOperators.Not} operator must contain exactly one argument");

                            var arg = ParseTree<T>(@operator.Arguments[0], param);

                            if (arg is MemberExpression memberExpr)
                            {
                                if (memberExpr.Type == typeof(bool))
                                    return memberExpr;
                                if (IsNonNullableValueType(memberExpr))
                                    return Expression.Constant(true);
                                return memberExpr.Type == typeof(string)
                                    ? Expression.AndAlso(
                                        Expression.NotEqual(memberExpr, Expression.Constant(null)),
                                        Expression.NotEqual(TrimStringMember(memberExpr), Expression.Constant(string.Empty))
                                    )
                                    : Expression.NotEqual(memberExpr, Expression.Constant(null));
                            }

                            return Expression.Not(Expression.Not(arg));
                        }

                    case JsOperators.Var:
                        {
                            if (@operator.Arguments.Count() != 1)
                                throw new Exception($"{JsOperators.Var} operator must contain exactly one argument");

                            var name = GetStringValue(@operator.Arguments.First());
                            if (string.IsNullOrWhiteSpace(name))
                                throw new JsonLogicParsingFailedException($"Name is mandatory for '{JsOperators.Var}' operator", rule);

                            return ExpressionExtensions.GetMemberExpression(param, name, CheckPropertiesPermissions ? _permissionedEntityProvider : null);
                        }

                    case JsOperators.In:
                        {
                            if (@operator.Arguments.Count() != 2)
                                throw new Exception($"{JsOperators.In} operator require two arguments");


                            if (@operator.Arguments[1] is JArray arrayArg)
                            {
                                if (!arrayArg.Any())
                                    return Expression.Constant(false);

                                var parsedArray = arrayArg.Select(i => ParseTree<T>(i, param)).ToArray();
                                var arg = ParseTree<T>(@operator.Arguments[0], param);
                                if (arg is MemberExpression memberExpr && memberExpr.Member.IsReferenceListProperty())
                                {
                                    arg = Expression.Convert(arg, typeof(Int64?));
                                }

                                var arrExpressions = parsedArray.Select(item =>
                                {
                                    ConvertGuids(arg, ref item);
                                    ConvertNumericConsts(arg, ref item);
                                    ConvertNullable(arg, ref item);

                                    return Expression.Equal(arg, item/*Expression.Convert(item, typeof(Int64?))*/);
                                }).ToArray();
                                return CombineExpressions<T>(arrExpressions, Expression.OrElse, param);
                            }
                            else
                            {
                                var containsMethod = typeof(string).GetRequiredMethod(nameof(string.Contains), [typeof(string)]);

                                var arg1 = ParseTree<T>(@operator.Arguments[0], param);
                                if (arg1 is ConstantExpression ce && ce.Value == null)
                                    arg1 = Expression.Constant(string.Empty);

                                var arg2 = ParseTree<T>(@operator.Arguments[1], param);

                                // note: `in` arguments are reversed
                                return Expression.Call(
                                        arg2,
                                        containsMethod,
                                        arg1);
                            }
                        }

                    case JsOperators.EndsWith:
                        {
                            var endsWithMethod = typeof(string).GetRequiredMethod(nameof(string.EndsWith), [typeof(string)]);

                            if (@operator.Arguments.Count() != 2)
                                throw new Exception($"{JsOperators.EndsWith} operator require two arguments");

                            var arg1 = ParseTree<T>(@operator.Arguments[0], param);
                            var arg2 = ParseTree<T>(@operator.Arguments[1], param);

                            return Expression.Call(
                                    arg1,
                                    endsWithMethod,
                                    arg2);
                        }

                    case JsOperators.StartsWith:
                        {
                            // note: now it supports only strings
                            // todo: add check
                            var startsWithMethod = typeof(string).GetRequiredMethod(nameof(string.StartsWith), [typeof(string)]);

                            if (@operator.Arguments.Count() != 2)
                                throw new Exception($"{JsOperators.StartsWith} operator require two arguments");

                            var arg1 = ParseTree<T>(@operator.Arguments[0], param);
                            var arg2 = ParseTree<T>(@operator.Arguments[1], param);

                            return Expression.Call(
                                    arg1,
                                    startsWithMethod,
                                    arg2);
                        }
                    case JsOperators.IsSatisfied:
                        {
                            var argsCount = @operator.Arguments.Count();
                            if (argsCount != 1 && argsCount != 2)
                                throw new Exception($"{JsOperators.IsSatisfied} operator must contain one or two arguments, number of arguments passed: {argsCount}");

                            var specNameArgument = @operator.Arguments[0];
                            var specConditionArgument = argsCount == 2 ? @operator.Arguments[1] : null;

                            // Check second argument if passed:
                            // 1. check a type of the value, it must be a boolean value
                            // 2. if the value is false - return truly expression, we needn't to check the specification in this case
                            if (specConditionArgument != null)
                            {
                                if (!(specConditionArgument is JValue specConditionValue))
                                    throw new JsonLogicParsingFailedException($"Second argument of `{JsOperators.IsSatisfied}` must be a json value", specConditionArgument);

                                if (specConditionValue.Type != JTokenType.Boolean)
                                    throw new JsonLogicParsingFailedException($"Second argument of `{JsOperators.IsSatisfied}` must be a boolean value", specConditionArgument);

                                var specConditionBool = (bool?)specConditionValue.Value == true;
                                if (!specConditionBool)
                                {
                                    // return truly expression
                                    return Expression.IsTrue(Expression.Constant(true));
                                }
                            }

                            if (!(specNameArgument is JObject jObject))
                                throw new ArgumentException($"Argument of `{JsOperators.IsSatisfied}` operator must be an object");

                            if (!TryGetOperator(jObject, out var parsedArgument))
                                throw new JsonLogicParsingFailedException($"Failed to parse argument of `{JsOperators.IsSatisfied}` operator", jObject);

                            if (parsedArgument.Arguments.Count() != 1)
                                throw new Exception($"{JsOperators.Var} operator must contain exactly one argument");

                            var specNameToken = parsedArgument.Arguments[0] as JValue;
                            var specName = specNameToken?.Value?.ToString();
                            if (string.IsNullOrWhiteSpace(specName))
                                throw new Exception($"Failed to extract specification name from arguments of `{JsOperators.IsSatisfied}` operator");

                            // Find specification by name. Note: specifications can be applied on top level only, so we pass T to the specifications manager
                            var specificationInfo = _specificationsFinder.FindSpecification(typeof(T), specName);

                            var specInstance = _specificationsManager.GetSpecificationInstance<T>(specificationInfo);

                            var specExpression = specInstance.ToExpression();

                            var lambda = specExpression.Body.ReplaceParameter(specExpression.Parameters.Single(), param);

                            return lambda;
                        }
                    case JsOperators.Now:
                        {
                            if (@operator.Arguments.Any())
                                throw new Exception($"{JsOperators.Now} operator doesn't support any arguments");

                            return Expression.Constant(Clock.Now);
                        }
                    case JsOperators.DateAdd:
                    case JsOperators.DateTimeAdd:
                        {
                            if (@operator.Arguments.Count() != 3)
                                throw new Exception($"{JsOperators.DateAdd} operator require 3 arguments: date, number and datepart");

                            var date = ParseTree<T>(@operator.Arguments[0], param);
                            var number = GetAsInt64(@operator.Arguments[1]);
                            if (number == null)
                                throw new ArgumentException($"{JsOperators.DateAdd}: the `number` argument must not be null");

                            var datepart = GetAsString(@operator.Arguments[2]);

                            switch (datepart)
                            {
                                case "minute":
                                    {
                                        var addMethod = typeof(DateTime).GetRequiredMethod(nameof(DateTime.Add), [typeof(TimeSpan)]);
                                        var timeSpan = TimeSpan.FromMinutes(number.Value);
                                        return Expression.Call(
                                            date,
                                            addMethod,
                                            Expression.Constant(timeSpan)
                                        );
                                    }
                                case "hour":
                                    {
                                        var addMethod = typeof(DateTime).GetRequiredMethod(nameof(DateTime.Add), [typeof(TimeSpan)]);
                                        var timeSpan = TimeSpan.FromHours(number.Value);
                                        return Expression.Call(
                                            date,
                                            addMethod,
                                            Expression.Constant(timeSpan)
                                        );
                                    }
                                case "day":
                                    {
                                        var addMethod = typeof(DateTime).GetRequiredMethod(nameof(DateTime.Add), [typeof(TimeSpan)]);
                                        var timeSpan = TimeSpan.FromDays(number.Value);
                                        return Expression.Call(
                                            date,
                                            addMethod,
                                            Expression.Constant(timeSpan)
                                        );
                                    }
                                case "week":
                                    {
                                        var addMethod = typeof(DateTime).GetRequiredMethod(nameof(DateTime.Add), [typeof(TimeSpan)]);
                                        var timeSpan = TimeSpan.FromDays(number.Value * 7);
                                        return Expression.Call(
                                            date,
                                            addMethod,
                                            Expression.Constant(timeSpan)
                                        );
                                    }
                                case "month":
                                    {
                                        var addMonthsMethod = typeof(DateTime).GetRequiredMethod(nameof(DateTime.AddMonths), [typeof(int)]);
                                        return Expression.Call(
                                            date,
                                            addMonthsMethod,
                                            Expression.Constant(checked((int)number.Value))
                                        );
                                    }
                                case "year":
                                    {
                                        var addYearsMethod = typeof(DateTime).GetRequiredMethod(nameof(DateTime.AddYears), [typeof(int)]);
                                        return Expression.Call(
                                            date,
                                            addYearsMethod,
                                            Expression.Constant(checked((int)number.Value))
                                        );
                                    }
                                default:
                                    throw new ArgumentException($"{JsOperators.DateAdd}: the `datepart` = `{datepart}` is not supported");
                            }
                        }
                    case JsOperators.Upper:
                        {
                            if (@operator.Arguments.Count() != 1)
                                throw new Exception($"{JsOperators.Upper} operator require 1 argument");

                            var arg = ParseTree<T>(@operator.Arguments[0], param);
                            var toUpperMethod = typeof(string).GetRequiredMethod(nameof(string.ToUpper), []);
                            return Expression.Call(arg, toUpperMethod);
                        }
                    case JsOperators.Lower:
                        {
                            if (@operator.Arguments.Count() != 1)
                                throw new Exception($"{JsOperators.Lower} operator require 1 argument");

                            var arg = ParseTree<T>(@operator.Arguments[0], param);
                            var toLowerMethod = typeof(string).GetRequiredMethod(nameof(string.ToLower), []);
                            return Expression.Call(arg, toLowerMethod);
                        }

                    #region functions over the row (string, arithmetic, date parts)

                    case JsOperators.Cat:
                        {
                            var args = ParseArguments<T>(@operator, param).Select(AsString).ToArray();
                            if (args.Length == 0)
                                throw new Exception($"{JsOperators.Cat} operator require at least 1 argument");
                            var concatMethod = typeof(string).GetRequiredMethod(nameof(string.Concat), [typeof(string), typeof(string)]);
                            return args.Skip(1).Aggregate(args[0], (acc, next) => Expression.Add(acc, next, concatMethod));
                        }
                    case JsOperators.Substr:
                        {
                            var count = @operator.Arguments.Count();
                            if (count != 2 && count != 3)
                                throw new Exception($"{JsOperators.Substr} operator require 2 or 3 arguments: string, start and optional length");

                            var text = AsString(ParseTree<T>(@operator.Arguments[0], param));
                            var start = GetAsInt64(@operator.Arguments[1]) ?? throw new ArgumentException($"{JsOperators.Substr}: the `start` argument must not be null");
                            if (start < 0)
                                throw new NotSupportedException($"{JsOperators.Substr}: a negative `start` is not supported");

                            var length = count == 3
                                ? GetAsInt64(@operator.Arguments[2]) ?? throw new ArgumentException($"{JsOperators.Substr}: the `length` argument must not be null")
                                : (Int64?)null;
                            if (length < 0)
                                throw new NotSupportedException($"{JsOperators.Substr}: a negative `length` is not supported");

                            if (text is ConstantExpression textConst && textConst.Value is string textValue)
                            {
                                var from = (int)Math.Min(start, textValue.Length);
                                var available = textValue.Length - from;
                                var take = length.HasValue ? (int)Math.Min(length.Value, available) : available;
                                return Expression.Constant(textValue.Substring(from, take));
                            }

                            if (length == null)
                                return Expression.Call(text, typeof(string).GetRequiredMethod(nameof(string.Substring), [typeof(int)]), Expression.Constant((int)start));
                            return Expression.Call(text, typeof(string).GetRequiredMethod(nameof(string.Substring), [typeof(int), typeof(int)]), Expression.Constant((int)start), Expression.Constant((int)length.Value));
                        }
                    case JsOperators.Trim:
                        {
                            var text = AsString(ParseSingleArgument<T>(@operator, param));
                            return Expression.Call(text, typeof(string).GetRequiredMethod(nameof(string.Trim), []));
                        }
                    case JsOperators.Length:
                        {
                            var text = AsString(ParseSingleArgument<T>(@operator, param));
                            return Expression.Property(text, nameof(string.Length));
                        }

                    case JsOperators.Add:
                        return ReduceArithmetic<T>(@operator, param, Expression.Add);
                    case JsOperators.Multiply:
                        return ReduceArithmetic<T>(@operator, param, Expression.Multiply);
                    case JsOperators.Subtract:
                        {
                            var args = ParseArguments<T>(@operator, param);
                            if (args.Length == 1)
                                return Expression.Negate(RequireNumeric(args[0], JsOperators.Subtract));
                            if (args.Length != 2)
                                throw new Exception($"{JsOperators.Subtract} operator require 1 or 2 arguments");
                            return Arithmetic(args[0], args[1], Expression.Subtract);
                        }
                    case JsOperators.Divide:
                        {
                            var args = ParseArguments<T>(@operator, param);
                            if (args.Length != 2)
                                throw new Exception($"{JsOperators.Divide} operator require 2 arguments");
                            // integer division would truncate `population / 1000`; JsonLogic divides as numbers, so integrals are promoted
                            return Arithmetic(args[0], args[1], Expression.Divide, promoteIntegral: true);
                        }
                    case JsOperators.Modulo:
                        {
                            var args = ParseArguments<T>(@operator, param);
                            if (args.Length != 2)
                                throw new Exception($"{JsOperators.Modulo} operator require 2 arguments");
                            return Arithmetic(args[0], args[1], Expression.Modulo);
                        }
                    case JsOperators.Abs:
                        {
                            var arg = UnwrapNullable(RequireNumeric(ParseSingleArgument<T>(@operator, param), JsOperators.Abs));
                            return Expression.Call(typeof(Math).GetRequiredMethod(nameof(Math.Abs), [arg.Type]), arg);
                        }
                    case JsOperators.Floor:
                        return RoundingFunction<T>(@operator, param, nameof(Math.Floor));
                    case JsOperators.Ceil:
                        return RoundingFunction<T>(@operator, param, nameof(Math.Ceiling));
                    case JsOperators.Round:
                        {
                            var count = @operator.Arguments.Count();
                            if (count != 1 && count != 2)
                                throw new Exception($"{JsOperators.Round} operator require 1 or 2 arguments: number and optional digits");
                            var arg = ToFloatingPoint(UnwrapNullable(RequireNumeric(ParseTree<T>(@operator.Arguments[0], param), JsOperators.Round)));
                            if (count == 1)
                                return Expression.Call(typeof(Math).GetRequiredMethod(nameof(Math.Round), [arg.Type]), arg);
                            var digits = GetAsInt64(@operator.Arguments[1]) ?? throw new ArgumentException($"{JsOperators.Round}: the `digits` argument must not be null");
                            return Expression.Call(typeof(Math).GetRequiredMethod(nameof(Math.Round), [arg.Type, typeof(int)]), arg, Expression.Constant((int)digits));
                        }

                    case JsOperators.Year:
                        return DatePart<T>(@operator, param, nameof(DateTime.Year));
                    case JsOperators.Month:
                        return DatePart<T>(@operator, param, nameof(DateTime.Month));
                    case JsOperators.Day:
                        return DatePart<T>(@operator, param, nameof(DateTime.Day));

                    #endregion

                    default:
                        throw new NotSupportedException($"Operator `{@operator.Name}` is not supported");
                }
            }

            return null;
        }

        #region helpers for functions over the row

        private static readonly Type[] NumericTypes = [typeof(byte), typeof(short), typeof(int), typeof(long), typeof(float), typeof(double), typeof(decimal)];

        private static bool IsNumericType(Type type) => NumericTypes.Contains(type.GetUnderlyingTypeIfNullable());

        private static bool IsIntegralType(Type type)
        {
            var underlying = type.GetUnderlyingTypeIfNullable();
            return underlying == typeof(byte) || underlying == typeof(short) || underlying == typeof(int) || underlying == typeof(long);
        }

        private Expression[] ParseArguments<T>(OperationProps @operator, ParameterExpression param) =>
            @operator.Arguments.Select(a => ParseTree<T>(a, param)).ToArray();

        private Expression ParseSingleArgument<T>(OperationProps @operator, ParameterExpression param)
        {
            if (@operator.Arguments.Count() != 1)
                throw new Exception($"{@operator.Name} operator require 1 argument");
            return ParseTree<T>(@operator.Arguments[0], param);
        }

        /// <summary>
        /// A string-typed expression: strings pass through, constants are formatted, anything else calls ToString().
        /// </summary>
        private Expression AsString(Expression expression)
        {
            if (expression.Type == typeof(string))
                return expression;
            if (expression is ConstantExpression constant)
                return Expression.Constant(constant.Value == null ? string.Empty : Convert.ToString(constant.Value, CultureInfo.InvariantCulture));
            return Expression.Call(expression, typeof(object).GetRequiredMethod(nameof(object.ToString), []));
        }

        private Expression RequireNumeric(Expression expression, string operatorName)
        {
            if (!IsNumericType(expression.Type))
                throw new NotSupportedException($"{operatorName}: numeric argument expected, got `{expression.Type.Name}`");
            return expression;
        }

        /// <summary>
        /// Nullable numbers become their underlying type: the SQL translation propagates NULL by itself.
        /// </summary>
        private static Expression UnwrapNullable(Expression expression)
        {
            var underlying = Nullable.GetUnderlyingType(expression.Type);
            return underlying == null ? expression : Expression.Convert(expression, underlying);
        }

        private static Expression ToFloatingPoint(Expression expression)
        {
            var type = expression.Type;
            if (type == typeof(decimal) || type == typeof(double))
                return expression;
            return ConvertTo(expression, type == typeof(float) ? typeof(double) : typeof(decimal));
        }

        private static Expression ConvertTo(Expression expression, Type type)
        {
            if (expression.Type == type)
                return expression;
            if (expression is ConstantExpression constant)
            {
                var underlying = Nullable.GetUnderlyingType(type) ?? type;
                var value = constant.Value == null ? null : Convert.ChangeType(constant.Value, underlying, CultureInfo.InvariantCulture);
                return Expression.Constant(value, type);
            }
            return Expression.Convert(expression, type);
        }

        /// <summary>
        /// The type both sides of an arithmetic operation are brought to: decimal wins over floating point, floating point over integral.
        /// </summary>
        private static Type WiderNumericType(Type a, Type b)
        {
            if (a == typeof(decimal) || b == typeof(decimal)) return typeof(decimal);
            if (a == typeof(double) || b == typeof(double) || a == typeof(float) || b == typeof(float)) return typeof(double);
            if (a == typeof(long) || b == typeof(long)) return typeof(long);
            return typeof(int);
        }

        private void AlignNumeric(ref Expression left, ref Expression right, bool promoteIntegral)
        {
            ConvertArithmeticConsts(left, ref right);
            ConvertArithmeticConsts(right, ref left);
            RequireNumeric(left, "arithmetic");
            RequireNumeric(right, "arithmetic");

            var target = WiderNumericType(left.Type.GetUnderlyingTypeIfNullable(), right.Type.GetUnderlyingTypeIfNullable());
            if (promoteIntegral && IsIntegralType(target))
                target = typeof(decimal);
            if (Nullable.GetUnderlyingType(left.Type) != null || Nullable.GetUnderlyingType(right.Type) != null)
                target = typeof(Nullable<>).MakeGenericType(target);

            left = ConvertTo(left, target);
            right = ConvertTo(right, target);
        }

        private Expression Arithmetic(Expression left, Expression right, Func<Expression, Expression, BinaryExpression> operation, bool promoteIntegral = false)
        {
            AlignNumeric(ref left, ref right, promoteIntegral);
            return operation(left, right);
        }

        private Expression ReduceArithmetic<T>(OperationProps @operator, ParameterExpression param, Func<Expression, Expression, BinaryExpression> operation)
        {
            var args = ParseArguments<T>(@operator, param);
            if (args.Length < 2)
                throw new Exception($"{@operator.Name} operator require at least 2 arguments");
            return args.Skip(1).Aggregate(args[0], (acc, next) => Arithmetic(acc, next, operation));
        }

        /// <summary>
        /// Math.Floor / Math.Ceiling. An integral argument is already whole, so it is returned as is.
        /// </summary>
        private Expression RoundingFunction<T>(OperationProps @operator, ParameterExpression param, string methodName)
        {
            var arg = UnwrapNullable(RequireNumeric(ParseSingleArgument<T>(@operator, param), @operator.Name));
            if (IsIntegralType(arg.Type))
                return arg;
            arg = ToFloatingPoint(arg);
            return Expression.Call(typeof(Math).GetRequiredMethod(methodName, [arg.Type]), arg);
        }

        private Expression DatePart<T>(OperationProps @operator, ParameterExpression param, string partName)
        {
            var arg = ParseSingleArgument<T>(@operator, param);
            if (arg.Type.GetUnderlyingTypeIfNullable() != typeof(DateTime))
                throw new NotSupportedException($"{@operator.Name}: date argument expected, got `{arg.Type.Name}`");
            return Expression.Property(UnwrapNullable(arg), partName);
        }

        #endregion

        private string? GetAsString(JToken token)
        {
            if (token is JValue value)
            {
                return value.Value?.ToString();
            }
            else
                throw new NotSupportedException();
        }

        private Int64? GetAsInt64(JToken token)
        {
            if (token is JValue value)
            {
                return value.Value != null
                    ? (Int64)value.Value
                    : null;
            }
            else
                throw new NotSupportedException();
        }

        private bool TryCompareMemberAndDateTime(Expression left, Expression right, Func<DateTime, DateTime> dateConverter, Binder binder, [NotNullWhen(true)] out Expression? expression)
        {
            expression = null;
            if (IsDateTimeMember(left) &&
                right is ConstantExpression constExpr && constExpr.Type == typeof(DateTime))
            {
                var dateExpr = Expression.Constant(dateConverter.Invoke(EnsureDateTime(constExpr.Value)));
                expression = SafeNullable(left, dateExpr, binder);
                return true;
            }

            return false;
        }

        private bool TryCompareMemberAndDate(Expression left, Expression right, Func<DateTime, DateTime> dateConverter, Binder binder, [NotNullWhen(true)] out Expression? expression)
        {
            expression = null;
            if (IsDateMember(left) &&
                right is ConstantExpression constExpr && constExpr.Type == typeof(DateTime))
            {
                var dateExpr = Expression.Constant(dateConverter.Invoke(EnsureDateTime(constExpr.Value)));
                expression = SafeNullable(left, dateExpr, binder);
                return true;
            }

            return false;
        }

        private bool TryCompareMemberAndTime(Expression left, Expression right, Func<TimeSpan, TimeSpan> timeConverter, Binder binder, [NotNullWhen(true)] out Expression? expression)
        {
            expression = null;
            if (IsTimeMember(left) && right.NodeType == ExpressionType.Constant)
            {
                right = ConvertTimeSpanConst(right, timeConverter);
                expression = SafeNullable(left, right, binder);
                return true;
            }

            return false;
        }

        private Expression ParseEqualExpression<T>(ParameterExpression param, OperationProps @operator)
        {
            return Compare<T>(param, @operator.Arguments, pair => pair,
                pair =>
            {
                var rightIsNullConst = pair.Right is ConstantExpression constantExpr && constantExpr.Value == null;
                var leftIsNullConst = pair.Left is ConstantExpression leftConstantExpr && leftConstantExpr.Value == null;
                if (rightIsNullConst && IsNonNullableValueType(pair.Left) || leftIsNullConst && IsNonNullableValueType(pair.Right))
                    return Expression.Constant(false);
                if (!rightIsNullConst)
                {
                    if (IsDateTimeMember(pair.Left) && pair.Right.NodeType == ExpressionType.Constant)
                    {
                        // for datetime we strip seconds and compare as a date range: HH:mm:00 <= member <= HH:mm:59
                        var from = ConvertDateTimeConst(pair.Right, d => d.StartOfTheMinute());
                        var to = ConvertDateTimeConst(pair.Right, d => d.EndOfTheMinute());

                        return CombineExpressions<T>(new Expression[]
                            {
                            SafeNullable(from, pair.Left, Expression.LessThanOrEqual),
                            SafeNullable(pair.Left, to, Expression.LessThanOrEqual),
                            },
                            Expression.AndAlso,
                            param);
                    }
                    if (IsDateMember(pair.Left) && pair.Right.NodeType == ExpressionType.Constant)
                    {
                        // date member should be compared as range: StartOfTheDay <= member <= EndOfTheDay
                        var from = ConvertDateTimeConst(pair.Right, d => d.StartOfTheDay());
                        var to = ConvertDateTimeConst(pair.Right, d => d.EndOfTheDay());

                        return CombineExpressions<T>(new Expression[]
                            {
                            SafeNullable(from, pair.Left, Expression.LessThanOrEqual),
                            SafeNullable(pair.Left, to, Expression.LessThanOrEqual),
                            },
                            Expression.AndAlso,
                            param);
                    }
                    if (IsTimeMember(pair.Left) && pair.Right.NodeType == ExpressionType.Constant)
                    {
                        // time member should be compared as range (from member:00 to member:59 seconds)
                        var from = ConvertTimeSpanConst(pair.Right, t => t.StartOfTheMinute());
                        var to = ConvertTimeSpanConst(pair.Right, d => d.EndOfTheMinute());

                        return CombineExpressions<T>(new Expression[]
                            {
                            SafeNullable(from, pair.Left, Expression.LessThanOrEqual),
                            SafeNullable(pair.Left, to, Expression.LessThanOrEqual),
                            },
                            Expression.AndAlso,
                            param);
                    }
                }

                ConvertEntityReferenceForEquality(param, pair);

                var convertedPair = PrepareExpressionPair(pair);
                return Expression.Equal(convertedPair.Left, convertedPair.Right);
            });
        }

        private static bool IsNonNullableValueType(Expression expression) =>
            expression.Type.IsValueType && Nullable.GetUnderlyingType(expression.Type) == null;

        private Expression SafeNullable(Expression left, Expression right, Binder binder)
        {
            ConvertNullable(left, ref right);
            ConvertNullable(right, ref left);

            return binder(left, right);
        }

        private bool IsDateMember(Expression expression)
        {
            if (!(expression is MemberExpression memberExpr) || expression.Type.GetUnderlyingTypeIfNullable() != typeof(DateTime))
                return false;

            var dataTypeAttribute = memberExpr.Member.GetAttributeOrNull<DataTypeAttribute>();
            return dataTypeAttribute?.DataType == DataType.Date;
        }

        private Expression ConvertDateTimeConst(Expression expression, Func<DateTime, DateTime> convertor)
        {
            if (expression is ConstantExpression constExpr && constExpr.Type == typeof(DateTime))
            {
                return Expression.Constant(convertor.Invoke(EnsureDateTime(constExpr.Value)));
            }
            return expression;
        }

        private Expression ConvertTimeSpanConst(Expression expression, Func<TimeSpan, TimeSpan> convertor)
        {
            if (!(expression is ConstantExpression constExpr))
                return expression;

            TimeSpan? value = constExpr.Type == typeof(TimeSpan)
                ? (TimeSpan?)constExpr.Value
                : constExpr.Type == typeof(Int64) && constExpr.Value != null
                    ? TimeSpan.FromSeconds((Int64)constExpr.Value)
                    : null;

            return value.HasValue
                ? Expression.Constant(convertor.Invoke(value.Value))
                : expression;
        }

        private bool IsDateTimeMember(Expression expression)
        {
            if (!(expression is MemberExpression memberExpr) || expression.Type.GetUnderlyingTypeIfNullable() != typeof(DateTime))
                return false;

            var dataTypeAttribute = memberExpr.Member.GetAttributeOrNull<DataTypeAttribute>();
            return dataTypeAttribute == null || dataTypeAttribute?.DataType == DataType.DateTime;
        }

        private bool IsTimeMember(Expression expression)
        {
            return expression is MemberExpression && expression.Type.GetUnderlyingTypeIfNullable() == typeof(TimeSpan);
        }

        private void ConvertGuids(Expression a, ref Expression b)
        {
            if (a.Type.GetUnderlyingTypeIfNullable() == typeof(Guid) && b.Type == typeof(string))
            {
                var toGuidMethod = typeof(StringHelper).GetRequiredMethod(nameof(StringHelper.ToGuid), [typeof(string)]);

                b = Expression.Call(
                    null,
                    toGuidMethod,
                    b);
            }
        }

        private void ConvertArithmeticConsts(Expression other, ref Expression maybeConst)
        {
            if (maybeConst is not ConstantExpression constExpr)
                return;
            if (constExpr.Type == typeof(string))
            {
                ConvertNumericConsts(other, ref maybeConst);
                return;
            }
            if (constExpr.Type == typeof(long) && constExpr.Value is long longValue
                && other.Type.GetUnderlyingTypeIfNullable() == typeof(int)
                && longValue >= int.MinValue && longValue <= int.MaxValue)
                maybeConst = Expression.Constant((int)longValue);
        }

        private void ConvertNumericConsts(Expression memberExpressionToCompare, ref Expression numericConstToConvert)
        {
            // the left side may be a member, or a computed value such as `(x + 1)`, `s.Length` or `d.Year`
            if (memberExpressionToCompare is ConstantExpression || !(numericConstToConvert is ConstantExpression constExpr))
                return;
            if (constExpr.Value == null)
                return;
            var memberExpr = memberExpressionToCompare;

            if (memberExpr.Type.GetUnderlyingTypeIfNullable() == typeof(int))
            {
                if (constExpr.Type == typeof(Int64) && constExpr.Value != null)
                {
                    var constValue = (Int64)constExpr.Value;
                    if (constValue <= int.MaxValue)
                        numericConstToConvert = Expression.Constant(Convert.ToInt32(constValue));
                    else
                        throw new OverflowException($"Constant value must be not grester than {int.MaxValue} (max int size) to compare with {memberExpr}, currtent value is {constValue}");
                }
                else
                    if (constExpr.Type == typeof(string) && int.TryParse((string?)constExpr.Value, out var intValue))
                        numericConstToConvert = Expression.Constant(intValue);
            }
            if (memberExpr.Type.GetUnderlyingTypeIfNullable() == typeof(Int64) && constExpr.Value != null)
            {
                if (constExpr.Type == typeof(int))
                    numericConstToConvert = Expression.Constant((Int64)constExpr.Value);
                else if (constExpr.Type == typeof(string) && Int64.TryParse((string)constExpr.Value, out var int64Value))
                    numericConstToConvert = Expression.Constant(int64Value);
            }
            if (memberExpr.Type.GetUnderlyingTypeIfNullable() == typeof(Double))
            {
                if (constExpr.Type == typeof(string))
                {
                    if (double.TryParse((string?)constExpr.Value, out var doubleValue))
                        numericConstToConvert = Expression.Constant(doubleValue);
                }
                else
                    numericConstToConvert = Expression.Constant(Convert.ToDouble(constExpr.Value));
            }
            if (memberExpr.Type.GetUnderlyingTypeIfNullable() == typeof(Decimal))
            {
                if (constExpr.Type == typeof(string))
                {
                    if (decimal.TryParse((string?)constExpr.Value, out var decimalValue))
                        numericConstToConvert = Expression.Constant(decimalValue);
                }
                else
                    numericConstToConvert = Expression.Constant(Convert.ToDecimal(constExpr.Value));
            }
            if (memberExpr.Type.GetUnderlyingTypeIfNullable() == typeof(Single))
            {
                if (constExpr.Type == typeof(string))
                {
                    if (Single.TryParse((string?)constExpr.Value, out var singleValue))
                        numericConstToConvert = Expression.Constant(singleValue);
                }
                else
                    numericConstToConvert = Expression.Constant(Convert.ToSingle(constExpr.Value));
            }
            if (memberExpr.Type.GetUnderlyingTypeIfNullable() == typeof(byte))
            {
                if (constExpr.Type == typeof(string))
                {
                    if (byte.TryParse((string?)constExpr.Value, out var byteValue))
                        numericConstToConvert = Expression.Constant(byteValue);
                }
                else
                    numericConstToConvert = Expression.Constant(Convert.ToByte(constExpr.Value));
            }
        }

        private void ConvertNullable(Expression a, ref Expression b)
        {
            if (ExpressionExtensions.IsNullableExpression(a) && !ExpressionExtensions.IsNullableExpression(b))
                b = Expression.Convert(b, a.Type);
        }

        private void ConvertEntityReferenceForEquality(ParameterExpression param, Expression potentialIdExpr, ref Expression potentialEntityRefExpr)
        {
            if (potentialEntityRefExpr is MemberExpression memberExpression &&
                memberExpression.Expression != null &&
                (memberExpression.Type.IsEntityType() || memberExpression.Type == typeof(GenericEntityReference)) &&
                potentialIdExpr is ConstantExpression idExpr &&
                idExpr.Value != null /* null values should be processed as references not as Id value*/)
            {
                var idName = $"{memberExpression.Member.Name}.{nameof(IEntity.Id)}";
                var expr = ExpressionExtensions.GetMemberExpression(memberExpression.Expression, idName);
                potentialEntityRefExpr = expr;
            }
        }

        private void ConvertEntityReferenceForEquality(ParameterExpression param, ExpressionPair pair)
        {
            var left = pair.Left;
            var right = pair.Right;

            ConvertEntityReferenceForEquality(param, left, ref right);
            ConvertEntityReferenceForEquality(param, right, ref left);

            pair.Left = left;
            pair.Right = right;
        }

        private Expression Compare<T>(ParameterExpression param, JToken[] tokens, Func<ExpressionPair, ExpressionPair> preparePair, Func<ExpressionPair, Expression> comparator)
        {
            var expressions = tokens.Select(t => ParseTree<T>(t, param)).ToArray();

            var pairs = SplitArgumentsIntoPair(expressions).Select(pair => preparePair(pair));

            var pairExpressions = pairs.Select(pair => comparator.Invoke(pair)).ToArray();

            return CombineExpressions<T>(pairExpressions, Expression.AndAlso, param);
        }

        private Expression ConvertRefListValue(Expression expression)
        {
            // return nullable and not nullable respectively
            return expression is MemberExpression memberExpr && memberExpr.Member.IsReferenceListProperty()
                ? memberExpr.Type.IsNullableType()
                    ? Expression.Convert(expression, typeof(Int64?))
                    : Expression.Convert(expression, typeof(Int64))
                : expression;
        }

        private ExpressionPair PrepareExpressionPair(ExpressionPair pair)
        {
            var left = pair.Left;
            var right = pair.Right;

            // convert reflist properties to Int64/Int64?
            left = ConvertRefListValue(left);
            right = ConvertRefListValue(right);

            // if one of arguments is a Guid and another one is a string - convert string to Guid
            ConvertGuids(left, ref right);
            ConvertGuids(right, ref left);

            ConvertNumericConsts(left, ref right);
            ConvertNumericConsts(right, ref left);

            // check nullability in pairs and convert not nullable argument to nullable if required
            ConvertNullable(left, ref right);
            ConvertNullable(right, ref left);

            return new ExpressionPair(left, right);
        }

        private IEnumerable<ExpressionPair> SplitArgumentsIntoPair(Expression[] arguments)
        {
            if (arguments.Count() < 2)
                throw new NotSupportedException("Number of arguments must be 2 or greater");

            var pairs = new List<ExpressionPair>();
            for (int i = 0; i < arguments.Count() - 1; i++)
            {
                pairs.Add(new ExpressionPair(arguments[i], arguments[i + 1]));
            }

            return pairs;
        }

        private string? GetStringValue(JToken arg)
        {
            if (arg == null)
                return null;

            if (arg is JValue value && value.Value is string stringValue)
                return stringValue;

            throw new NotSupportedException("Not supported value type");
        }

        public bool CheckPropertiesPermissions { get; set; }

        /// <summary>
        /// Get operation props
        /// </summary>
        /// <param name="rule"></param>
        /// <returns></returns>
        public OperationProps? GetOperation(JToken rule)
        {
            if (rule is JObject ruleObj)
            {
                var p = ruleObj.Properties().First();
                var operationName = p.Name;
                var operationArguments = (p.Value is JArray jArrayArgs)
                    ? jArrayArgs.ToArray()
                    : [p.Value];
                return new OperationProps
                {
                    Name = operationName,
                    Arguments = operationArguments,
                };
            }

            return null;
        }

        public bool IsOperator(JToken rule)
        {
            return TryGetOperator(rule, out var _);
        }

        public bool TryGetOperator(JToken rule, [NotNullWhen(true)] out OperationProps? @operator)
        {
            if (!(rule is JObject ruleObj) || ruleObj.Properties().Count() != 1)
            {
                @operator = null;
                return false;
            }

            var p = ruleObj.Properties().First();
            var operationName = p.Name;
            var operationArguments = (p.Value is JArray jArrayArgs)
                ? jArrayArgs.ToArray()
                : [p.Value];

            @operator = new OperationProps
            {
                Name = operationName,
                Arguments = operationArguments
            };
            return true;
        }

        /// inheritedDoc
        public Expression<Func<T, bool>>? ParseExpressionOf<T>(string rule)
        {
            if (string.IsNullOrWhiteSpace(rule))
                return null;

            // Parse json into hierarchical structure
            var jsonLogic = JObject.Parse(rule);

            return ParseExpressionOf<T>(jsonLogic);
        }

        public bool TryEvaluateConstant(JToken node, out object? value)
        {
            value = null;
            var param = Expression.Parameter(typeof(object), "ent");
            try
            {
                var expression = ParseTree<object>(node, param);
                if (ParameterUsageFinder.UsesParameter(expression))
                    return false;
                value = Expression.Lambda(expression).Compile().DynamicInvoke();
                return true;
            }
            catch
            {
                return false;
            }
        }

        private sealed class ParameterUsageFinder : ExpressionVisitor
        {
            private bool _found;

            public static bool UsesParameter(Expression expression)
            {
                var finder = new ParameterUsageFinder();
                finder.Visit(expression);
                return finder._found;
            }

            protected override Expression VisitParameter(ParameterExpression node)
            {
                _found = true;
                return base.VisitParameter(node);
            }
        }

        /// inheritedDoc
        public Expression<Func<T, bool>>? ParseExpressionOf<T>(JObject rule)
        {
            if (rule.IsNullOrEmpty())
                return null;

            var itemExpression = Expression.Parameter(typeof(T), "ent");
            var conditions = ParseTree<T>(rule, itemExpression);
            if (conditions.CanReduce)
            {
                conditions = conditions.ReduceAndCheck();
            }

            var query = Expression.Lambda<Func<T, bool>>(conditions, itemExpression);
            return query;
        }

        public Func<T, bool>? ParsePredicateOf<T>(string rule)
        {
            if (string.IsNullOrWhiteSpace(rule))
                return null;

            // Parse json into hierarchical structure
            var jsonLogic = JObject.Parse(rule);

            return ParsePredicateOf<T>(jsonLogic);
        }

        public Func<T, bool>? ParsePredicateOf<T>(JObject rule)
        {
            if (rule.IsNullOrEmpty())
                return null;

            var query = ParseExpressionOf<T>(rule).NotNull();
            return query.Compile();
        }

        private Expression TrimStringMember(MemberExpression member)
        {
            var trimMethod = typeof(string).GetRequiredMethod(nameof(string.Trim), []);

            return Expression.Call(member, trimMethod);
        }

        public bool EvaluatePredicateInternal<T>(T model, string predicate)
        {
            var expression = ParsePredicateOf<T>(predicate).NotNull();
            return expression.Invoke(model);
        }

        public bool EvaluatePredicate(object model, string predicate)
        {
            var method = this.GetType().GetRequiredMethod(nameof(EvaluatePredicateInternal));
            var modelType = model.GetType();
            var genericMethod = method.MakeGenericMethod(modelType);

            var result = genericMethod.Invoke(this, [model, predicate]);
            return EnsureBool(result);
        }

        #region Type guards

        private DateTime EnsureDateTime(object? value)
        {
            if (value == null || value.GetType().GetUnderlyingTypeIfNullable() != typeof(DateTime))
                throw new ArgumentException($"Value must be of type {typeof(DateTime).FullName}");

            return (DateTime)value;
        }

        private bool EnsureBool(object? value)
        {
            if (value == null || value.GetType().GetUnderlyingTypeIfNullable() != typeof(bool))
                throw new ArgumentException($"Value must be of type {typeof(bool).FullName}");

            return (bool)value;
        }

        #endregion
    }

    public static class JsOperators
    {
        public const string Equal = "==";
        public const string StrictEqual = "===";
        public const string NotEqual = "!=";
        public const string StrictNotEqual = "!==";
        public const string Less = "<";
        public const string LessOrEqual = "<=";
        public const string Greater = ">";
        public const string GreaterOrEqual = ">=";
        public const string Var = "var";
        public const string And = "and";
        public const string Or = "or";
        public const string DoubleNegotiation = "!!";
        public const string Negotiation = "!";
        public const string Not = "not";
        public const string In = "in";
        public const string StartsWith = "startsWith";
        public const string EndsWith = "endsWith";
        public const string IsSatisfied = "is_satisfied";
        public const string DateAdd = "date_add";
        public const string DateTimeAdd = "datetime_add";
        public const string Now = "now";
        public const string Upper = "toUpperCase";
        public const string Lower = "toLowerCase";

        // functions over the row, emitted by the query builder when an expression only reads columns and literals
        public const string Cat = "cat";
        public const string Substr = "substr";
        public const string Trim = "trim";
        public const string Length = "length";
        public const string Add = "+";
        public const string Subtract = "-";
        public const string Multiply = "*";
        public const string Divide = "/";
        public const string Modulo = "%";
        public const string Abs = "abs";
        public const string Floor = "floor";
        public const string Ceil = "ceil";
        public const string Round = "round";
        public const string Year = "year";
        public const string Month = "month";
        public const string Day = "day";
    }

    public class ExpressionPair
    {
        public Expression Left { get; set; }
        public Expression Right { get; set; }

        public ExpressionPair(Expression left, Expression right)
        {
            Left = left;
            Right = right;
        }
    }
}
