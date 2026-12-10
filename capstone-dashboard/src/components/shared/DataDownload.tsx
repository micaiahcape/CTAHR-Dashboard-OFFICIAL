import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faDownload, faCaretUp, faCaretDown, faX } from '@fortawesome/free-solid-svg-icons'
import styles from "@/css/download.module.css"
import React, { useState, useMemo, useEffect } from 'react'

export default function DataDownload ({rawRows, aggRows} : {rawRows: any[], aggRows: Record<string, any>[]}) {
    if (aggRows.length == 0) return <></>

    const overflow_rows = 15

    const [csvType, setCsvType] = useState<"raw"|"agg">("agg")
    const [selectedCols, setSelectedCols] = useState<Record<string, boolean>>({})
    const [menuOpen, setMenuOpen] = useState<boolean>(false)

    useEffect(() => {
        const cols_status: Record<string, boolean> = {}
        const cols_ref = csvType == "agg" ? Object.keys(aggRows[0]) : Object.keys(rawRows[0])
        cols_ref.forEach(col => {cols_status[col] = true})
        console.log(JSON.stringify(cols_status))
        setSelectedCols(cols_status)
    }, [csvType])
    
    
    const narrowed_down_cols: string[] = []
    Object.keys(selectedCols).forEach((col) => {if (selectedCols[col]) narrowed_down_cols.push(col)})

    function buildCsvFromRows(rowsForCsv: any[]) {
        if (rowsForCsv.length === 0) return "";
        const escape = (v: unknown) => {
            const s = String(v ?? "");
            return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        };
        const contents = [narrowed_down_cols.join(","), ...rowsForCsv.map((r) => narrowed_down_cols.map((c) => escape(r[c])).join(","))].join("\n");
        return contents
    }
    
    function triggerCsvDownload(filename: string, contents: string) {
        const blob = new Blob(["\uFEFF" + contents.replace(/\n/g, "\r\n")], {
            type: "text/csv;charset=utf-8;",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    }
    
    const handleDownload = () => {
        // mat
        const csv =  csvType == "agg" ? buildCsvFromRows(aggRows) : buildCsvFromRows(rawRows);
        triggerCsvDownload(`output.csv`, csv);
    };

    function handleColumn (colName: string) {
        const cols_status_copy = {...selectedCols}
        console.log(cols_status_copy)
        cols_status_copy[colName] = !cols_status_copy[colName]
        setSelectedCols(cols_status_copy)
    }

    const safe = (s: string) => s.replace(/[^\w\-]+/g, "_");

    const tableRows = csvType == "agg" ? aggRows : rawRows
    const tableHeaders = csvType == "agg" ? Object.keys(aggRows[0]) : Object.keys(rawRows[0])

    return (
        <div className={styles["download-body"]}>
            {menuOpen && (
                <div className={styles["download-menu"]}>
                    <div className={styles["x-icon-holder"]} onClick={() => setMenuOpen(false)}>
                        <FontAwesomeIcon icon={faX} className={styles["x-icon"]}/>
                    </div>
                    {rawRows.length > 0 && (
                        <div className={styles["format-option"]}>
                            <p className={styles["option-text"]}>Data format</p>
                            <div className={styles["format-option-toggle"]}>
                                <p className={`${styles["format-option-toggle-left"]} ${csvType == "agg" ? styles.active : ""}`} onClick={() => setCsvType("agg")}>{csvType == "agg" ? "Agg ☑" : "Agg"}</p>
                                <p className={`${styles["format-option-toggle-right"]} ${csvType == "raw" ? styles.active : ""}`} onClick={() => setCsvType("raw")}>{csvType == "raw" ? "Raw ☑" : "Raw"}</p>
                            </div>
                        </div>)}
                    <p className={styles["option-text"]}>Columns to include</p>
                    <div className={styles["option-holder"]}>
                        {tableHeaders.map((col: string) => (
                            <div key={col} className={`${styles["column-option"]} ${selectedCols[col] ? styles.active : ""}`} onClick={() => handleColumn(col)}>{selectedCols[col] ? col + " ☑" : col}</div>
                        ))}
                    </div>
                    

                    <p className={styles["option-text"]}>CSV Preview <i className={styles["table-description"]}>{"(" + tableRows.length + " rows and " + narrowed_down_cols.length + " columns)"}</i></p>
                    <div className={styles["table-wrapper"]} key={selectedCols.toString()}>
                        <table className={styles["data-table"]}>
                            <thead className={styles["table-header-container"]}>
                                <tr>
                                    {narrowed_down_cols.map((key: any) => (
                                        <th className={styles["table-header"]}>{safe(key)}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {tableRows.map((row: any, index: number) => (
                                    (index < overflow_rows) && <tr key={index}>
                                        {narrowed_down_cols.map((key: string) => (
                                            <td className={styles["table-content"]}>{row[key]}</td>
                                        ))}
                                    </tr>
                                ))}   
                            </tbody>
                        </table>
                        {(tableRows.length > overflow_rows) && <div className={styles["table-footer"]}><i>...{tableRows.length - overflow_rows} more rows hidden</i></div>}
                    </div>

                    <div className={styles["download-btn"]}>
                        <div className={styles["download-icon-holder"]}>
                            <FontAwesomeIcon icon={faDownload} className={styles["download-icon"]}/>
                        </div>
                        <p className={styles["download-text"]} onClick={() => handleDownload()}>Download data (CSV)</p>
                    </div>
                </div>
            )}

            <div className={`${styles["download-menu-toggle-btn"]} ${menuOpen ? styles.active : ""}`}  onClick={() => setMenuOpen(!menuOpen)}>
                <p className={styles["download-menu-toggle-text"]}>{menuOpen ? "Close" : "Download options"}</p>
                <div className={styles["up-icon-holder"]}>
                    {menuOpen ? <FontAwesomeIcon icon={faCaretDown} className={styles["up-icon"]}/> : <FontAwesomeIcon icon={faCaretUp} className={styles["up-icon"]}/>}
                </div>
            </div>
        </div>
    )
}