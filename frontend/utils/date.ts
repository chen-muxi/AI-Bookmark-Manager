export function formatTimeAgoCN(dateString: string | null | undefined): string {
    if (!dateString) return '刚刚';

    // Fix Timezone: Treat backend dates as UTC if no timezone specified
    let targetDateStr = dateString;
    if (!targetDateStr.endsWith('Z') && !targetDateStr.includes('+')) {
        targetDateStr += 'Z';
    }

    const date = new Date(targetDateStr);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 0) return '刚刚'; // Prevent future time glitches
    if (diffInSeconds < 60) return '刚刚';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}分钟前`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}小时前`;
    if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 86400)}天前`;

    // Over 1 month, show specific date
    return date.toLocaleDateString('zh-CN');
}
