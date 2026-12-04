import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faDownload } from '@fortawesome/free-solid-svg-icons'
import styles from "@/css/download.module.css"
import React, { useState, useMemo } from 'react'

export default function DataDownload ({rawDataRows, aggRows} : {rawDataRows: any, aggRows: Array<Record<string, any>>[]}) {
    if (aggRows.length == 0) return <></>

    const cols_ref = Object.keys(aggRows[0])
    const overflow_rows = 15

    const cols_status = useMemo(() => {
        const cols_status_obj: Record<string, boolean> = {}
    
        cols_ref.forEach(col => {cols_status_obj[col] = true})
        console.log(JSON.stringify(cols_status_obj))
        return cols_status_obj
    }, [])

    const [selectedCols, setSelectedCols] = useState<Record<string, boolean>>(cols_status)

    const narrowed_down_cols: string[] = []
    Object.keys(selectedCols).forEach((col) => {if (selectedCols[col]) narrowed_down_cols.push(col)})

    function buildCsvFromRows(rowsForCsv: any[]) {
        if (rowsForCsv.length === 0) return "";
        const escape = (v: unknown) => {
            const s = String(v ?? "");
            return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        };
        return [narrowed_down_cols.join(","), ...rowsForCsv.map((r) => narrowed_down_cols.map((c) => escape(r[c])).join(","))].join("\n");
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
        const csv = buildCsvFromRows(aggRows);
        triggerCsvDownload(`output.csv`, csv);
    };

    function handleColumn (colName: string) {
        const cols_status_copy = {...selectedCols}
        console.log(cols_status_copy)
        cols_status_copy[colName] = !cols_status_copy[colName]
        setSelectedCols(cols_status_copy)
    }

    const safe = (s: string) => s.replace(/[^\w\-]+/g, "_");

    return (
        <div className={styles["download-body"]}>
            <div className={styles["download-menu"]}>
                <p className={styles["option-text"]}>Columns to include</p>
                {cols_ref.map((col: string) => (
                    <div key={col} className={`${styles["column-option"]} ${selectedCols[col] ? styles.active : ""}`} onClick={() => handleColumn(col)}>{selectedCols[col] ? col + " ☑" : col}</div>
                ))}

                <p className={styles["preview-text"]}>CSV Preview</p>
                
                <p className={styles[""]}></p>
                <div className={styles["table-wrapper"]}>
                    <table className={styles["data-table"]}>
                        <thead className={styles["table-header-container"]}>
                            <tr>
                                {narrowed_down_cols.map((key: any) => (
                                     <th className={styles["table-header"]}>{safe(key)}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {aggRows.map((row: any, index: number) => (
                                (index < overflow_rows) && <tr key={index}>
                                    {narrowed_down_cols.map((key: string) => (
                                        <td className={styles["table-content"]}>{row[key]}</td>
                                    ))}
                                </tr>
                            ))}
                            
                        </tbody>
                        
                    </table>
                    {(aggRows.length > overflow_rows) && <div className={styles["table-footer"]}><i>...{aggRows.length - overflow_rows} more rows hidden</i></div>}
                </div>
            </div>
            <div className={styles["download-btn"]}>
                <div className={styles["download-icon-holder"]}>
                    <FontAwesomeIcon icon={faDownload} className={styles["download-icon"]}/>
                </div>
                <p className={styles["download-text"]} onClick={() => handleDownload()}>Download data</p>
            </div>
        </div>
    )
}