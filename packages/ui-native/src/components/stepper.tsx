import * as React from "react";
import { Text, View, ViewProps } from "react-native";

import { cn } from "../utils";
import { Icon } from "./icon";

type Orientation = "horizontal" | "vertical";

type StepperContextValue = {
  activeStep: number;
  orientation: Orientation;
  isSubStepper: boolean;
  disableConnector: boolean;
};

const StepperContext = React.createContext<StepperContextValue>({
  activeStep: 0,
  orientation: "horizontal",
  isSubStepper: false,
  disableConnector: false,
});

const StepperItemContext = React.createContext<{
  isActive: boolean;
  isCompleted: boolean;
} | null>(null);

export type StepperProps = ViewProps & {
  activeStep?: number;
  orientation?: Orientation;
  disableConnector?: boolean;
  className?: string;
};

export function Stepper({
  activeStep = 0,
  orientation = "horizontal",
  disableConnector = false,
  className,
  children,
  ...props
}: StepperProps) {
  return (
    <StepperContext.Provider
      value={{ activeStep, orientation, isSubStepper: false, disableConnector }}
    >
      <View
        className={cn(
          "flex",
          orientation === "vertical" ? "flex-col gap-4" : "flex-row",
          className,
        )}
        {...props}
      >
        {React.Children.map(children, (child, index) =>
          React.isValidElement(child)
            ? React.cloneElement(child as React.ReactElement<any>, {
                index,
                isLast: index === React.Children.count(children) - 1,
              })
            : child,
        )}
      </View>
    </StepperContext.Provider>
  );
}

export type StepperItemProps = ViewProps & {
  index?: number;
  isLast?: boolean;
  className?: string;
};

export function StepperItem({
  className,
  children,
  index = 0,
  isLast,
  ...props
}: StepperItemProps) {
  const { activeStep, orientation, isSubStepper, disableConnector } =
    React.useContext(StepperContext);
  const isCompleted = index < activeStep;
  const isActive = index === activeStep;

  const childrenArray = React.Children.toArray(children);
  const hasSubStepper = childrenArray.some(
    (child) =>
      React.isValidElement(child) &&
      child.type === SubStepper &&
      orientation === "vertical",
  );

  const rendered = childrenArray.map((child) => {
    if (!React.isValidElement(child)) return child;
    if (child.type === SubStepper) {
      return orientation === "vertical" ? child : null;
    }
    if (child.type === StepperContent) return child;
    return React.cloneElement(child as React.ReactElement<any>, {
      isActive,
      isCompleted,
      step: index + 1,
      isLast,
      isFirst: index === 0,
    });
  });

  const indicator = rendered.find(
    (child) => React.isValidElement(child) && child.type === StepperIndicator,
  );
  const content = rendered.filter(
    (child) => React.isValidElement(child) && child.type !== StepperIndicator,
  );

  return (
    <StepperItemContext.Provider value={{ isActive, isCompleted }}>
      <View
        className={cn(
          "relative flex",
          orientation === "vertical" ? "flex-col" : "flex-1 flex-col",
          className,
        )}
        {...props}
      >
        {orientation === "vertical" && !isLast && !disableConnector && (
          <View
            className={cn(
              "absolute w-[3px] bg-gray-300 dark:bg-gray-600",
              isSubStepper
                ? "bottom-[-0.5rem] left-[5px] top-[8px]"
                : "bottom-[-1rem] left-[19px] top-[20px]",
            )}
          >
            <View
              className="w-full bg-green-200"
              style={{
                height: isCompleted
                  ? "100%"
                  : isActive && hasSubStepper
                    ? "50%"
                    : "0%",
              }}
            />
          </View>
        )}
        <View
          className={cn(
            "relative flex w-full",
            orientation === "vertical"
              ? isSubStepper
                ? "flex-row items-start gap-4"
                : "flex-row items-start gap-6"
              : "flex-col items-center",
          )}
        >
          {orientation === "horizontal" ? (
            <View className="relative h-10 w-full flex-row items-center justify-center">
              {!isLast && !disableConnector && (
                <View className="absolute left-1/2 top-1/2 h-[2px] w-full -translate-y-1/2 bg-gray-300 dark:bg-gray-600">
                  <View
                    className="h-full bg-green-200"
                    style={{
                      width: isCompleted
                        ? "100%"
                        : isActive && hasSubStepper
                          ? "50%"
                          : "0%",
                    }}
                  />
                </View>
              )}
              {indicator}
            </View>
          ) : (
            indicator
          )}
          <View className="w-full flex-col items-center pt-1.5 text-center">
            {content}
          </View>
        </View>
      </View>
    </StepperItemContext.Provider>
  );
}

export type StepperIndicatorProps = ViewProps & {
  isActive?: boolean;
  isCompleted?: boolean;
  step?: number;
  icon?: React.ReactNode;
  isLast?: boolean;
  isFirst?: boolean;
  className?: string;
};

export function StepperIndicator({
  className,
  isActive,
  isCompleted,
  step,
  icon,
  ...props
}: StepperIndicatorProps) {
  const { isSubStepper } = React.useContext(StepperContext);

  if (isSubStepper) {
    return (
      <View
        className={cn(
          "relative z-10 mt-1.5 h-3 w-3 shrink-0 rounded-full",
          isActive
            ? "bg-green-200"
            : isCompleted
              ? "bg-green-200"
              : "bg-gray-400",
          className,
        )}
        {...props}
      />
    );
  }

  return (
    <View
      className={cn(
        "relative z-10 h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-medium",
        isActive
          ? "border-2 border-green-200 bg-white dark:bg-gray-800"
          : isCompleted
            ? "border-2 border-green-200 bg-green-200"
            : "border-2 border-gray-400 bg-white dark:bg-gray-800",
        className,
      )}
      {...props}
    >
      {isCompleted ? (
        <Icon type="check" size="sm" />
      ) : icon ? (
        icon
      ) : (
        <Text className="text-sm font-medium text-dark dark:text-light">
          {step}
        </Text>
      )}
    </View>
  );
}

export function StepperContent({ className, ...props }: ViewProps) {
  const { orientation, isSubStepper } = React.useContext(StepperContext);
  return (
    <View
      className={cn(
        orientation === "vertical"
          ? isSubStepper
            ? "pb-2 pl-0"
            : "pb-4 pl-0"
          : "mt-2",
        className,
      )}
      {...props}
    />
  );
}

export function StepperTitle({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { isSubStepper } = React.useContext(StepperContext);
  return (
    <Text
      className={cn(
        "font-medium leading-none text-dark dark:text-light",
        isSubStepper ? "text-sm" : "text-base",
        className,
      )}
      {...props}
    />
  );
}

export function StepperDescription({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text className={cn("mt-1 text-sm text-gray-400", className)} {...props} />
  );
}

export type SubStepperProps = StepperProps;

export function SubStepper({
  className,
  children,
  activeStep = 0,
  disableConnector = false,
  ...props
}: SubStepperProps) {
  const { orientation } = React.useContext(StepperContext);
  const parentItem = React.useContext(StepperItemContext);
  const effectiveActiveStep =
    parentItem && !parentItem.isActive && !parentItem.isCompleted
      ? -1
      : activeStep;

  return (
    <StepperContext.Provider
      value={{
        activeStep: effectiveActiveStep,
        orientation,
        isSubStepper: true,
        disableConnector,
      }}
    >
      <View
        className={cn(
          "mt-4 gap-2",
          orientation === "vertical" ? "flex-col" : "flex-row",
          className,
        )}
        {...props}
      >
        {React.Children.map(children, (child, index) =>
          React.isValidElement(child)
            ? React.cloneElement(child as React.ReactElement<any>, {
                index,
                isLast: index === React.Children.count(children) - 1,
              })
            : child,
        )}
      </View>
    </StepperContext.Provider>
  );
}
