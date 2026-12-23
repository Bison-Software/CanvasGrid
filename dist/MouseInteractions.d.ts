import type { Page, Locator } from '@playwright/test';
export type Grid = {
    cols: number;
    rows: number;
};
/** Point inside a cell: the center of one of its 3x3 sub-areas */
export declare enum CellPosition {
    TopLeft = "top-left",
    Top = "top",
    TopRight = "top-right",
    Left = "left",
    Center = "center",
    Right = "right",
    BottomLeft = "bottom-left",
    Bottom = "bottom",
    BottomRight = "bottom-right"
}
/** A CellPosition, or its string value: CellPosition.TopLeft or 'top-left' */
export type CellPositionLike = CellPosition | `${CellPosition}`;
export declare class MouseInteractions {
    private page;
    private canvas;
    private grid;
    constructor(page: Page, canvas: Locator, grid: Grid);
    /** Get the center coordinates of a grid cell in page pixels */
    private getCellCenter;
    /** Clicks the center of a cell, or a corner or edge of it: 'top-left', 'bottom', ... */
    clickCell(col: number, row: number, position?: CellPositionLike): Promise<void>;
    /**
     * Hovers over the center of a cell using realistic mouse movement
     * Canvas elements often need more realistic mouse hover simulation
     */
    hoverCell(col: number, row: number, options?: {
        moveSteps?: number;
        jitterAmount?: number;
        dwellTime?: number;
    }): Promise<void>;
    /** Double-clicks the center of a cell */
    doubleClickCell(col: number, row: number): Promise<void>;
    /** Right-clicks the center of a cell */
    rightClickCell(col: number, row: number): Promise<void>;
    /** Drags from one cell to another */
    dragFromCellToCell(fromCol: number, fromRow: number, toCol: number, toRow: number): Promise<void>;
}
