import * as React from "react";
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  View,
  ViewProps,
} from "react-native";

import { cn } from "../utils";
import { Icon } from "./icon";

export type CarouselApi = {
  scrollTo: (index: number) => void;
  scrollPrev: () => void;
  scrollNext: () => void;
  selectedIndex: () => number;
  canScrollPrev: () => boolean;
  canScrollNext: () => boolean;
};

type CarouselContextValue = {
  orientation: "horizontal" | "vertical";
  index: number;
  count: number;
  setCount: (count: number) => void;
  scrollTo: (index: number) => void;
  scrollPrev: () => void;
  scrollNext: () => void;
  canScrollPrev: boolean;
  canScrollNext: boolean;
  itemWidth: number;
  itemHeight: number;
  setViewport: (width: number, height: number) => void;
};

const CarouselContext = React.createContext<CarouselContextValue | null>(null);

function useCarousel() {
  const context = React.useContext(CarouselContext);
  if (!context)
    throw new Error("useCarousel must be used within a <Carousel />");
  return context;
}

export type CarouselProps = ViewProps & {
  opts?: { loop?: boolean; startIndex?: number };
  orientation?: "horizontal" | "vertical";
  setApi?: (api: CarouselApi) => void;
  className?: string;
};

export function Carousel({
  orientation = "horizontal",
  opts,
  setApi,
  className,
  children,
  ...props
}: CarouselProps) {
  const [index, setIndex] = React.useState(opts?.startIndex ?? 0);
  const [count, setCount] = React.useState(0);
  const [viewport, setViewportState] = React.useState({ width: 0, height: 0 });
  const scrollRef = React.useRef<ScrollView>(null);

  const setViewport = React.useCallback((width: number, height: number) => {
    setViewportState((current) =>
      current.width === width && current.height === height
        ? current
        : { width, height },
    );
  }, []);

  const scrollTo = React.useCallback(
    (nextIndex: number) => {
      if (count <= 0) return;
      const loop = opts?.loop;
      let bounded = nextIndex;
      if (loop) {
        bounded = ((nextIndex % count) + count) % count;
      } else {
        bounded = Math.max(0, Math.min(count - 1, nextIndex));
      }
      setIndex(bounded);
      if (orientation === "horizontal") {
        scrollRef.current?.scrollTo({
          x: bounded * viewport.width,
          animated: true,
        });
      } else {
        scrollRef.current?.scrollTo({
          y: bounded * viewport.height,
          animated: true,
        });
      }
    },
    [count, opts?.loop, orientation, viewport.height, viewport.width],
  );

  const scrollPrev = React.useCallback(
    () => scrollTo(index - 1),
    [index, scrollTo],
  );
  const scrollNext = React.useCallback(
    () => scrollTo(index + 1),
    [index, scrollTo],
  );
  const canScrollPrev = opts?.loop ? count > 1 : index > 0;
  const canScrollNext = opts?.loop ? count > 1 : index < count - 1;

  React.useEffect(() => {
    if (!setApi) return;
    setApi({
      scrollTo,
      scrollPrev,
      scrollNext,
      selectedIndex: () => index,
      canScrollPrev: () => canScrollPrev,
      canScrollNext: () => canScrollNext,
    });
  }, [
    canScrollNext,
    canScrollPrev,
    index,
    scrollNext,
    scrollPrev,
    scrollTo,
    setApi,
  ]);

  return (
    <CarouselContext.Provider
      value={{
        orientation,
        index,
        count,
        setCount,
        scrollTo,
        scrollPrev,
        scrollNext,
        canScrollPrev,
        canScrollNext,
        itemWidth: viewport.width,
        itemHeight: viewport.height,
        setViewport,
      }}
    >
      <CarouselScrollRefContext.Provider value={scrollRef}>
        <View className={cn("relative", className)} {...props}>
          {children}
        </View>
      </CarouselScrollRefContext.Provider>
    </CarouselContext.Provider>
  );
}

const CarouselScrollRefContext =
  React.createContext<React.RefObject<ScrollView | null> | null>(null);

export function CarouselContent({
  className,
  children,
  ...props
}: ViewProps & { children?: React.ReactNode }) {
  const { orientation, setCount, setViewport, scrollTo, index } = useCarousel();
  const scrollRef = React.useContext(CarouselScrollRefContext);
  const items = React.Children.toArray(children);

  React.useEffect(() => {
    setCount(items.length);
  }, [items.length, setCount]);

  const onMomentumEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement } = event.nativeEvent;
    const size =
      orientation === "horizontal"
        ? layoutMeasurement.width
        : layoutMeasurement.height;
    if (!size) return;
    const nextIndex = Math.round(
      (orientation === "horizontal" ? contentOffset.x : contentOffset.y) / size,
    );
    scrollTo(nextIndex);
  };

  return (
    <View
      onLayout={(event) =>
        setViewport(
          event.nativeEvent.layout.width,
          event.nativeEvent.layout.height,
        )
      }
      className="overflow-hidden"
      {...props}
    >
      <ScrollView
        ref={scrollRef}
        horizontal={orientation === "horizontal"}
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumEnd}
      >
        <View
          className={cn(
            "flex",
            orientation === "horizontal" ? "flex-row" : "flex-col",
            className,
          )}
        >
          {items.map((child, itemIndex) =>
            React.isValidElement(child)
              ? React.cloneElement(child as React.ReactElement<any>, {
                  key: child.key ?? itemIndex,
                  __carouselIndex: itemIndex,
                })
              : child,
          )}
        </View>
      </ScrollView>
    </View>
  );
}

export function CarouselItem({
  className,
  children,
  __carouselIndex: _carouselIndex,
  ...props
}: ViewProps & { __carouselIndex?: number }) {
  const { orientation, itemWidth, itemHeight } = useCarousel();
  return (
    <View
      className={cn(
        "min-w-0 shrink-0 grow-0",
        orientation === "horizontal" ? "px-2" : "py-2",
        className,
      )}
      style={{
        width:
          orientation === "horizontal" && itemWidth ? itemWidth : undefined,
        height:
          orientation === "vertical" && itemHeight ? itemHeight : undefined,
      }}
      {...props}
    >
      {children}
    </View>
  );
}

export type CarouselButtonProps = React.ComponentProps<typeof Pressable> & {
  variant?: "secondary" | "primary" | "ghost";
  size?: "icon" | "sm" | "md";
};

export function CarouselPrevious({
  className,
  disabled,
  onPress,
  ...props
}: CarouselButtonProps) {
  const { orientation, scrollPrev, canScrollPrev } = useCarousel();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Previous slide"
      disabled={disabled || !canScrollPrev}
      onPress={(event) => {
        onPress?.(event);
        scrollPrev();
      }}
      className={cn(
        "absolute h-8 w-8 items-center justify-center rounded-full bg-white/90 dark:bg-gray-800/90",
        orientation === "horizontal"
          ? "left-2 top-1/2 -translate-y-1/2"
          : "left-1/2 top-2 -translate-x-1/2",
        (!canScrollPrev || disabled) && "opacity-40",
        className,
      )}
      {...props}
    >
      <Icon type="chevron-left" size="md" />
    </Pressable>
  );
}

export function CarouselNext({
  className,
  disabled,
  onPress,
  ...props
}: CarouselButtonProps) {
  const { orientation, scrollNext, canScrollNext } = useCarousel();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Next slide"
      disabled={disabled || !canScrollNext}
      onPress={(event) => {
        onPress?.(event);
        scrollNext();
      }}
      className={cn(
        "absolute h-8 w-8 items-center justify-center rounded-full bg-white/90 dark:bg-gray-800/90",
        orientation === "horizontal"
          ? "right-2 top-1/2 -translate-y-1/2"
          : "bottom-2 left-1/2 -translate-x-1/2",
        (!canScrollNext || disabled) && "opacity-40",
        className,
      )}
      {...props}
    >
      <Icon type="chevron-right" size="md" />
    </Pressable>
  );
}
